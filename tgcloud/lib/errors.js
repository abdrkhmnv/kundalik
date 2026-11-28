import { EndpointError } from 'sdk';

/**
 * Foydalanuvchiga ko'rsatiladigan xatoni tashlaydi.
 * EndpointError xabari va `code` parametri Mini App'ga qaytadi.
 */
export function fail(message, code = 'BAD_REQUEST', extra = {}) {
  throw new EndpointError(message, { code, ...extra });
}

export function isEndpointError(err) {
  return err instanceof EndpointError;
}
