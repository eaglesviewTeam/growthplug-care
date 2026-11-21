import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, NotFoundException } from '@nestjs/common';
import { Response } from 'express';

/** Express's text for a request no route matches, e.g. "Cannot POST /api/v1/auth/x". */
const UNMATCHED_ROUTE = /^Cannot [A-Z]+ \//;

/**
 * Answers an unmatched route with a plain "Not found" instead of echoing the
 * method and path back. Every other NotFoundException ("Guard not found.")
 * is sent exactly as Nest would.
 */
@Catch(NotFoundException)
export class RouteNotFoundFilter implements ExceptionFilter {
  catch(exception: NotFoundException, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (UNMATCHED_ROUTE.test(exception.message)) {
      response.status(HttpStatus.NOT_FOUND).json({ statusCode: HttpStatus.NOT_FOUND, message: 'Not found' });
      return;
    }
    response.status(exception.getStatus()).json(exception.getResponse());
  }
}
