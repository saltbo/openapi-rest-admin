const MOST_KEPT = 10;

export class OpenedRecords {
  private readonly pages = new Map<string, string[]>();

  of(page: string): string[] {
    return this.pages.get(page) ?? [];
  }

  add(page: string, record: string): void {
    this.pages.set(page, [record, ...this.of(page).filter((known) => known !== record)].slice(0, MOST_KEPT));
  }

  forget(page: string, record: string): void {
    this.pages.set(page, this.of(page).filter((known) => known !== record));
  }
}
