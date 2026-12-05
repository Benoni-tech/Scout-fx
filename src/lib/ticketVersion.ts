/**
 * Bump when emailed tickets need replacing (e.g. their QR link was wrong). Every ticket
 * email records the version it was sent with, so admins can re-send only the old ones.
 * 2: QR codes and links sent before Dec 2026 pointed at a mistyped site address.
 *
 * Kept in its own file so the admin page (client side) can use it without pulling in
 * the server-only ticket code.
 */
export const TICKET_VERSION = 2;
