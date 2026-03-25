/**
 * @fileoverview UseInterceptors 拦截器装饰器
 *
 * @UseInterceptors() 用于将拦截器（Interceptor）绑定到控制器或方法上。
 * 拦截器是 NestJS 请求处理管道中的重要组件，可以在方法执行前后进行额外处理。
 *
 * 核心概念:
 * - 拦截器（Interceptor）: 实现 NestInterceptor 接口的类
 * - 基于 RxJS: 使用 Observable 处理请求和响应流
 * - AOP（面向切面编程）: 在不修改业务代码的情况下添加横切关注点
 *
 * 执行时机:
 * - Before: 在路由处理器执行之前
 * - After: 在路由处理器执行之后，响应发送之前
 *
 * 常见使用场景:
 * - 日志记录（请求/响应日志）
 * - 响应数据转换
 * - 异常映射
 * - 缓存
 * - 超时处理
 * - 重试逻辑
 *
 * 元数据存储:
 * - INTERCEPTORS_METADATA: 存储应用于控制器或方法的拦截器列表
 */

import { INTERCEPTORS_METADATA } from '../../constants';
import { NestInterceptor } from '../../interfaces';
import { extendArrayMetadata } from '../../utils/extend-metadata.util';
import { isFunction } from '../../utils/shared.utils';
import { validateEach } from '../../utils/validate-each.util';

/**
 * @UseInterceptors() 装饰器
 *
 * 将拦截器绑定到控制器或方法的作用域。
 *
 * 作用域规则:
 * - 控制器级别: 拦截器应用于该控制器的所有方法
 * - 方法级别: 拦截器仅应用于该特定方法
 * - 全局级别: 使用 app.useGlobalInterceptors() 应用于所有路由
 *
 * 执行顺序:
 * - 请求时: 全局 -> 控制器 -> 方法
 * - 响应时: 方法 -> 控制器 -> 全局（洋葱模型）
 *
 * @param interceptors 拦截器实例或拦截器类（可以是单个或多个）
 * @returns MethodDecorator & ClassDecorator 方法和类装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 日志拦截器（记录请求和响应）
 *
 * @Injectable()
 * export class LoggingInterceptor implements NestInterceptor {
 *   private readonly logger = new Logger('HTTP');
 *
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     const request = context.switchToHttp().getRequest();
 *     const { method, url } = request;
 *     const now = Date.now();
 *
 *     this.logger.log(`请求开始: ${method} ${url}`);
 *
 *     return next.handle().pipe(
 *       tap(response => {
 *         const responseTime = Date.now() - now;
 *         this.logger.log(`请求结束: ${method} ${url} - ${responseTime}ms`);
 *       }),
 *     );
 *   }
 * }
 *
 * // 应用到控制器
 * @Controller('users')
 * @UseInterceptors(LoggingInterceptor)
 * export class UsersController {
 *   @Get()
 *   findAll() {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 响应转换拦截器（统一响应格式）
 *
 * export interface Response<T> {
 *   success: boolean;
 *   data: T;
 *   timestamp: string;
 * }
 *
 * @Injectable()
 * export class TransformInterceptor<T>
 *   implements NestInterceptor<T, Response<T>>
 * {
 *   intercept(
 *     context: ExecutionContext,
 *     next: CallHandler,
 *   ): Observable<Response<T>> {
 *     return next.handle().pipe(
 *       map(data => ({
 *         success: true,
 *         data,
 *         timestamp: new Date().toISOString(),
 *       })),
 *     );
 *   }
 * }
 *
 * // 原始响应: { name: 'John', age: 25 }
 * // 转换后: { success: true, data: { name: 'John', age: 25 }, timestamp: '...' }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 缓存拦截器
 *
 * @Injectable()
 * export class CacheInterceptor implements NestInterceptor {
 *   constructor(private readonly cacheManager: Cache) {}
 *
 *   async intercept(
 *     context: ExecutionContext,
 *     next: CallHandler,
 *   ): Promise<Observable<any>> {
 *     const request = context.switchToHttp().getRequest();
 *     const cacheKey = `cache:${request.url}`;
 *
 *     // 尝试从缓存获取
 *     const cached = await this.cacheManager.get(cacheKey);
 *     if (cached) {
 *       return of(cached);  // 返回缓存数据
 *     }
 *
 *     // 执行处理器并缓存结果
 *     return next.handle().pipe(
 *       tap(response => this.cacheManager.set(cacheKey, response, 3600)),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 超时拦截器
 *
 * @Injectable()
 * export class TimeoutInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     return next.handle().pipe(
 *       timeout(5000),  // 5秒超时
 *       catchError(err => {
 *         if (err instanceof TimeoutError) {
 *           throw new RequestTimeoutException('请求超时');
 *         }
 *         throw err;
 *       }),
 *     );
 *   }
 * }
 *
 * // 应用到特定方法
 * @Controller('reports')
 * export class ReportsController {
 *   @Get('generate')
 *   @UseInterceptors(TimeoutInterceptor)
 *   async generateReport() {
 *     // 可能耗时较长的操作
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 异常映射拦截器
 *
 * @Injectable()
 * export class ErrorsInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     return next.handle().pipe(
 *       catchError(err => {
 *         // 将所有数据库错误映射为 BadGateway
 *         if (err instanceof QueryFailedError) {
 *           throw new BadGatewayException('数据库操作失败');
 *         }
 *         throw err;
 *       }),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 多个拦截器组合
 *
 * @Controller('api')
 * @UseInterceptors(LoggingInterceptor, TransformInterceptor)
 * export class ApiController {
 *   @Get('data')
 *   @UseInterceptors(CacheInterceptor)  // 额外添加缓存
 *   getData() {
 *     return { message: 'Hello' };
 *   }
 * }
 *
 * // 执行顺序（洋葱模型）:
 * // 请求 -> LoggingInterceptor(before) -> TransformInterceptor(before)
 * //      -> CacheInterceptor(before) -> Controller
 * // 响应 -> CacheInterceptor(after) -> TransformInterceptor(after)
 * //      -> LoggingInterceptor(after) -> 客户端
 * ```
 *
 * @example
 * ```typescript
 * // 场景7: 带参数的拦截器（使用 mixin）
 *
 * function TimeoutInterceptor(timeout: number) {
 *   @Injectable()
 *   class TimeoutInterceptorMixin implements NestInterceptor {
 *     intercept(context: ExecutionContext, next: CallHandler) {
 *       return next.handle().pipe(timeout(timeout));
 *     }
 *   }
 *   return mixin(TimeoutInterceptorMixin);
 * }
 *
 * @Controller('items')
 * export class ItemsController {
 *   @Get('quick')
 *   @UseInterceptors(TimeoutInterceptor(1000))  // 1秒超时
 *   quickEndpoint() {}
 *
 *   @Get('slow')
 *   @UseInterceptors(TimeoutInterceptor(30000))  // 30秒超时
 *   slowEndpoint() {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景8: 全局拦截器注册
 *
 * // main.ts
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 方式1: 直接注册（不能注入依赖）
 *   app.useGlobalInterceptors(new LoggingInterceptor());
 *
 *   await app.listen(3000);
 * }
 *
 * // 方式2: 通过模块注册（可以注入依赖）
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
 */
export function UseInterceptors(
  ...interceptors: (NestInterceptor | Function)[]
): MethodDecorator & ClassDecorator {
  return (
    target: any,
    key?: string | symbol,
    descriptor?: TypedPropertyDescriptor<any>,
  ) => {
    // 验证函数: 检查传入的拦截器是否有效
    // 有效的拦截器必须是函数（类）或具有 intercept 方法的对象（实例）
    const isInterceptorValid = <T extends Function | Record<string, any>>(
      interceptor: T,
    ) =>
      interceptor &&
      (isFunction(interceptor) || isFunction(interceptor.intercept));

    // 判断是方法装饰器还是类装饰器
    if (descriptor) {
      // === 方法装饰器模式 ===

      // 验证所有传入的拦截器
      validateEach(
        target.constructor,
        interceptors,
        isInterceptorValid,
        '@UseInterceptors',
        'interceptor',
      );

      // 将拦截器添加到方法的元数据中（追加模式）
      extendArrayMetadata(
        INTERCEPTORS_METADATA,
        interceptors,
        descriptor.value,
      );
      return descriptor;
    }

    // === 类装饰器模式 ===

    // 验证所有传入的拦截器
    validateEach(
      target,
      interceptors,
      isInterceptorValid,
      '@UseInterceptors',
      'interceptor',
    );

    // 将拦截器添加到类的元数据中（追加模式）
    extendArrayMetadata(INTERCEPTORS_METADATA, interceptors, target);
    return target;
  };
}
