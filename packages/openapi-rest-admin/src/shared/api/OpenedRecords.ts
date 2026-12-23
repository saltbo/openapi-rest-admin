const MOST_KEPT = 10;

export interface OpenedRecord {
  page: string;
  record: string;
}

export class OpenedRecords {
  private opened: OpenedRecord[] = [];

  of(page: string): string[] {
    return this.opened.filter((known) => known.page === page).map(({ record }) => record);
  }

  latest(): OpenedRecord[] {
    return this.opened;
  }

  add(page: string, record: string): void {
    const others = this.of(page).filter((known) => known !== record);
    const dropped = others.slice(MOST_KEPT - 1);
    this.opened = [{ page, record }, ...this.opened.filter((known) => known.page !== page || (known.record !== record && !dropped.includes(known.record)))];
  }

  forget(page: string, record: string): void {
    this.opened = this.opened.filter((known) => known.page !== page || known.record !== record);
  }
}
