export class SocialError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status }
}
export const fail = (code, message, status = 400) => { throw new SocialError(code, message, status) }
