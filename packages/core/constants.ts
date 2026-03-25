/**
 * NestJS Core 常量定义
 *
 * 本文件定义了 NestJS 核心模块使用的各种常量，包括：
 * - 系统消息常量（用于日志输出）
 * - 全局增强器令牌（用于注册全局 Guard、Pipe、Interceptor、Filter）
 *
 * @module constants
 */
import { EnhancerSubtype } from '@nestjs/common/constants';

/**
 * 系统消息常量
 *
 * 这些消息用于应用程序生命周期中的日志输出，提供统一的消息格式。
 *
 * @example
 * ```typescript
 * import { MESSAGES } from '@nestjs/core/constants';
 *
 * // 在日志中使用
 * console.log(MESSAGES.APPLICATION_START);
 * // 输出: "Starting Nest application..."
 * ```
 */
export const MESSAGES = {
  /** 应用启动消息 - 当 NestFactory.create() 被调用时显示 */
  APPLICATION_START: `Starting Nest application...`,

  /** 应用就绪消息 - 当应用初始化完成并开始监听时显示 */
  APPLICATION_READY: `Nest application successfully started`,

  /** 微服务就绪消息 - 当微服务启动成功时显示 */
  MICROSERVICE_READY: `Nest microservice successfully started`,

  /** 未知异常消息 - 当发生未处理的异常时返回给客户端 */
  UNKNOWN_EXCEPTION_MESSAGE: 'Internal server error',

  /** 关闭时错误消息 - 当应用关闭过程中发生错误时显示 */
  ERROR_DURING_SHUTDOWN: 'Error happened during shutdown',

  /** 需要先调用 listen 的提示消息 - 当在 listen 之前调用 getUrl 时抛出 */
  CALL_LISTEN_FIRST:
    'app.listen() needs to be called before calling app.getUrl()',
};

/**
 * 全局拦截器令牌
 *
 * 使用此令牌可以在模块的 providers 中注册全局拦截器。
 * 拦截器可以在函数执行前后添加额外的逻辑，如日志记录、响应转换、缓存等。
 *
 * @example
 * ```typescript
 * import { APP_INTERCEPTOR } from '@nestjs/core';
 * import { LoggingInterceptor } from './logging.interceptor';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_INTERCEPTOR,
 *       useClass: LoggingInterceptor,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 创建一个日志拦截器
 * @Injectable()
 * export class LoggingInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     console.log('Before...');
 *     const now = Date.now();
 *     return next
 *       .handle()
 *       .pipe(
 *         tap(() => console.log(`After... ${Date.now() - now}ms`)),
 *       );
 *   }
 * }
 * ```
 */
export const APP_INTERCEPTOR = 'APP_INTERCEPTOR';

/**
 * 全局管道令牌
 *
 * 使用此令牌可以在模块的 providers 中注册全局管道。
 * 管道用于数据转换和验证，在路由处理程序执行之前处理输入数据。
 *
 * @example
 * ```typescript
 * import { APP_PIPE } from '@nestjs/core';
 * import { ValidationPipe } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_PIPE,
 *       useClass: ValidationPipe,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 使用工厂提供者配置 ValidationPipe
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_PIPE,
 *       useFactory: () => new ValidationPipe({
 *         whitelist: true,           // 自动剥离非白名单属性
 *         forbidNonWhitelisted: true, // 存在非白名单属性时抛出错误
 *         transform: true,            // 自动转换类型
 *       }),
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 */
export const APP_PIPE = 'APP_PIPE';

/**
 * 全局守卫令牌
 *
 * 使用此令牌可以在模块的 providers 中注册全局守卫。
 * 守卫用于实现身份验证和授权逻辑，决定请求是否可以继续处理。
 *
 * @example
 * ```typescript
 * import { APP_GUARD } from '@nestjs/core';
 * import { AuthGuard } from './auth.guard';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_GUARD,
 *       useClass: AuthGuard,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 创建一个角色守卫
 * @Injectable()
 * export class RolesGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     const roles = this.reflector.get<string[]>('roles', context.getHandler());
 *     if (!roles) {
 *       return true;
 *     }
 *     const request = context.switchToHttp().getRequest();
 *     const user = request.user;
 *     return roles.some(role => user.roles?.includes(role));
 *   }
 * }
 * ```
 */
export const APP_GUARD = 'APP_GUARD';

/**
 * 全局异常过滤器令牌
 *
 * 使用此令牌可以在模块的 providers 中注册全局异常过滤器。
 * 异常过滤器用于捕获和处理应用程序中抛出的异常，提供统一的错误响应格式。
 *
 * @example
 * ```typescript
 * import { APP_FILTER } from '@nestjs/core';
 * import { HttpExceptionFilter } from './http-exception.filter';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_FILTER,
 *       useClass: HttpExceptionFilter,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 创建一个 HTTP 异常过滤器
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *     const request = ctx.getRequest<Request>();
 *     const status = exception.getStatus();
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       timestamp: new Date().toISOString(),
 *       path: request.url,
 *       message: exception.message,
 *     });
 *   }
 * }
 * ```
 */
export const APP_FILTER = 'APP_FILTER';

/**
 * 增强器令牌到子类型的映射
 *
 * 此映射用于将全局增强器令牌（APP_GUARD、APP_INTERCEPTOR 等）
 * 转换为对应的增强器子类型字符串，供内部模块使用。
 *
 * @internal
 *
 * 映射关系：
 * - APP_GUARD -> 'guard'
 * - APP_INTERCEPTOR -> 'interceptor'
 * - APP_PIPE -> 'pipe'
 * - APP_FILTER -> 'filter'
 */
export const ENHANCER_TOKEN_TO_SUBTYPE_MAP: Record<
  | typeof APP_GUARD
  | typeof APP_PIPE
  | typeof APP_FILTER
  | typeof APP_INTERCEPTOR,
  EnhancerSubtype
> = {
  [APP_GUARD]: 'guard',
  [APP_INTERCEPTOR]: 'interceptor',
  [APP_PIPE]: 'pipe',
  [APP_FILTER]: 'filter',
} as const;
