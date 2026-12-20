export class FoliosError extends Error {
  constructor(message, status = 400, code = "FOLIOS_ERROR") {
    super(message);
    this.name = "FoliosError";
    this.status = status;
    this.code = code;
  }
}
