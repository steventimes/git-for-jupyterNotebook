import * as vscode from 'vscode';
import { BaselineMode } from '../git/reader';
import { SourceCell } from '../notebook/normalize';

export interface DeletedCellsSnapshot {
  notebook: vscode.Uri; mode: BaselineMode; revision: string;
  cells: { index: number; cell: SourceCell }[];
  deletionsIncomplete: boolean;
  valid: () => boolean;
}

// Virtual documents are readonly; only a bounded excerpt is retained per preview.
export class DeletedCells implements vscode.TextDocumentContentProvider, vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<vscode.Uri>();
  readonly onDidChange = this.changed.event;
  private readonly previews = new Map<string, { notebook: string; content: string }>();
  private serial = 0;
  private disposed = false;
  provideTextDocumentContent(uri: vscode.Uri): string {
    return this.previews.get(uri.toString())?.content ?? 'Preview expired. Run Show Deleted Cells again.';
  }
  private expire(uri: vscode.Uri): void {
    if (!this.previews.delete(uri.toString())) return;
    this.changed.fire(uri);
  }
  // Content or baseline changes invalidate every preview; stale opens only expire their own URI.
  invalidate(notebook: vscode.Uri): void {
    for (const [key, preview] of this.previews) if (preview.notebook === notebook.toString()) this.expire(vscode.Uri.parse(key));
  }
  async show(snapshot: DeletedCellsSnapshot): Promise<void> {
    if (!snapshot.cells.length) {
      void vscode.window.showInformationMessage(snapshot.deletionsIncomplete
        ? 'No confirmed deleted cells. Notebook cell matching is incomplete, so other deletions may still be undetermined. Use Refresh to retry.'
        : 'No deleted cells in the selected baseline.');
      return;
    }
    const selected = await vscode.window.showQuickPick(snapshot.cells.map(({ index, cell }) => ({
      label: `Cell ${index + 1} (${cell.kind})`,
      description: cell.source.split('\n', 1)[0]!.slice(0, 100).replace(/\r/g, ''), index, cell,
    })), { title: `Deleted cells — ${snapshot.mode} (${snapshot.revision.slice(0, 12)})`,
      placeHolder: snapshot.deletionsIncomplete
        ? 'Only confirmed deletions are listed; others may be undetermined. Use Refresh to retry.'
        : 'Select a deleted cell to view its baseline source' });
    if (!selected || this.disposed || !snapshot.valid()) return;
    let end = Math.min(selected.cell.source.length, 64_000);
    if (end < selected.cell.source.length && /[\uD800-\uDBFF]/.test(selected.cell.source[end - 1]!)) end--;
    const uri = vscode.Uri.from({ scheme: 'notebook-git-deleted', path: `/deleted-cell-${selected.index + 1}-${++this.serial}.txt` });
    this.invalidate(snapshot.notebook);
    this.previews.set(uri.toString(), { notebook: snapshot.notebook.toString(), content:
      `${snapshot.mode} — ${snapshot.revision}\nDeleted baseline cell ${selected.index + 1} (${selected.cell.kind})\n\n` +
      selected.cell.source.slice(0, end) + (end < selected.cell.source.length ? '\n\nPreview truncated at 64,000 characters.' : '') });
    const document = await vscode.workspace.openTextDocument(uri);
    if (this.disposed || !snapshot.valid()) { this.expire(uri); return; }
    await vscode.window.showTextDocument(document, { preview: true, preserveFocus: false });
  }
  dispose(): void {
    this.disposed = true;
    for (const key of this.previews.keys()) {
      this.previews.delete(key);
      this.changed.fire(vscode.Uri.parse(key));
    }
    this.changed.dispose();
  }
}
