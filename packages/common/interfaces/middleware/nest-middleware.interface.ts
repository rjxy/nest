/**
 * NestJS 中间件接口
 *
 * @description
 * 定义 NestJS 中间件的标准接口。中间件是在路由处理程序之前执行的函数，
 * 可以访问请求对象（req）、响应对象（res）以及应用程序请求-响应周期中的下一个中间件函数（next）。
 *
 * 中间件的主要用途：
 * - 执行任何代码
 * - 对请求和响应对象进行更改
 * - 结束请求-响应周期
 * - 调用堆栈中的下一个中间件函数
 * - 如果当前中间件函数没有结束请求-响应周期，它必须调用 next() 将控制权传递给下一个中间件函数
 *
 * @remarks
 * 中间件支持依赖注入。与提供者和控制器一样，它们可以在同一模块内注入可用的依赖项。
 *
 * @see https://docs.nestjs.com/middleware
 *
 * @publicApi
 *
 * @example
 * 基本的日志中间件实现
 * ```typescript
 * import { Injectable, NestMiddleware } from '@nestjs/common';
 * import { Request, Response, NextFunction } from 'express';
 *
 * @Injectable()
 * export class LoggerMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
 *     next();
 *   }
 * }
 * ```
 *
 * @example
 * 带有依赖注入的认证中间件
 * ```typescript
 * import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
 * import { Request, Response, NextFunction } from 'express';
 * import { AuthService } from './auth.service';
 *
 * @Injectable()
 * export class AuthMiddleware implements NestMiddleware {
 *   constructor(private readonly authService: AuthService) {}
 *
 *   async use(req: Request, res: Response, next: NextFunction) {
 *     const token = req.headers.authorization?.replace('Bearer ', '');
 *     if (!token) {
 *       throw new UnauthorizedException('缺少认证令牌');
 *     }
 *
 *     const user = await this.authService.validateToken(token);
 *     if (!user) {
 *       throw new UnauthorizedException('无效的认证令牌');
 *     }
 *
 *     req['user'] = user;
 *     next();
 *   }
 * }
 * ```
 *
 * @example
 * 函数式中间件（不需要依赖注入时使用）
 * ```typescript
 * import { Request, Response, NextFunction } from 'express';
 *
 * export function loggerMiddleware(req: Request, res: Response, next: NextFunction) {
 *   console.log(`请求来自: ${req.ip}`);
 *   next();
 * }
 * ```
 *
 * @template TRequest - 请求对象类型，默认为 any，通常为 Express.Request 或 Fastify.Request
 * @template TResponse - 响应对象类型，默认为 any，通常为 Express.Response 或 Fastify.Reply
 */
export interface NestMiddleware<TRequest = any, TResponse = any> {
  /**
   * 中间件的核心方法
   *
   * @description
   * 当请求到达时，NestJS 会调用此方法。在此方法中，你可以执行任何逻辑，
   * 如日志记录、认证验证、请求转换等。
   *
   * @param req - 请求对象，包含 HTTP 请求信息（headers、body、params 等）
   * @param res - 响应对象，用于向客户端发送响应
   * @param next - 下一个中间件函数，调用它将控制权传递给下一个中间件
   *               可以传入 error 参数来触发错误处理中间件
   *
   * @returns 可以返回任何值，通常返回 void 或 Promise<void>
   */
  use(req: TRequest, res: TResponse, next: (error?: any) => void): any;
}
