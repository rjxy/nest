/**
 * @fileoverview UseFilters 异常过滤器装饰器
 *
 * @UseFilters() 用于将异常过滤器（Exception Filter）绑定到控制器或方法上。
 * 异常过滤器是 NestJS 请求处理管道的最后一环，负责捕获和处理异常。
 *
 * 核心概念:
 * - 异常过滤器（Exception Filter）: 实现 ExceptionFilter 接口的类
 * - 职责: 捕获异常并转换为友好的 HTTP 响应
 * - 执行时机: 在任何异常被抛出时
 *
 * 与 @Catch() 的关系:
 * - @Catch(): 定义过滤器捕获哪些类型的异常
 * - @UseFilters(): 将过滤器应用到控制器或方法
 *
 * 元数据存储:
 * - EXCEPTION_FILTERS_METADATA: 存储应用于控制器或方法的过滤器列表
 */

import { EXCEPTION_FILTERS_METADATA } from '../../constants';
import { ExceptionFilter } from '../../index';
import { extendArrayMetadata } from '../../utils/extend-metadata.util';
import { isFunction } from '../../utils/shared.utils';
import { validateEach } from '../../utils/validate-each.util';

/**
 * @UseFilters() 装饰器
 *
 * 将异常过滤器绑定到控制器或方法的作用域。
 *
 * 作用域规则:
 * - 控制器级别: 过滤器应用于该控制器的所有方法
 * - 方法级别: 过滤器仅应用于该特定方法
 * - 全局级别: 使用 app.useGlobalFilters() 应用于所有路由
 *
 * 执行顺序:
 * 方法过滤器 -> 控制器过滤器 -> 全局过滤器
 * （就近原则：先尝试最近的过滤器）
 *
 * @param filters 过滤器实例或过滤器类（可以是单个或多个）
 * @returns MethodDecorator & ClassDecorator 方法和类装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 控制器级别异常处理
 *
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
 *
 * // 应用到控制器
 * @Controller('users')
 * @UseFilters(HttpExceptionFilter)
 * export class UsersController {
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {
 *     throw new NotFoundException(`用户 ${id} 不存在`);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 方法级别异常处理
 *
 * @Controller('payments')
 * export class PaymentsController {
 *   @Post()
 *   @UseFilters(PaymentExceptionFilter)  // 只处理支付相关异常
 *   processPayment(@Body() dto: PaymentDto) {
 *     throw new PaymentFailedException('余额不足');
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 多个过滤器
 *
 * @Controller('orders')
 * @UseFilters(
 *   BusinessExceptionFilter,   // 处理业务异常
 *   ValidationExceptionFilter, // 处理验证异常
 *   HttpExceptionFilter,       // 处理 HTTP 异常
 * )
 * export class OrdersController {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 使用过滤器实例（可传入配置）
 *
 * @Controller('api')
 * @UseFilters(new HttpExceptionFilter({ logErrors: true }))
 * export class ApiController {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 全局过滤器
 *
 * // main.ts - 方式1
 * app.useGlobalFilters(new AllExceptionsFilter());
 *
 * // app.module.ts - 方式2（可注入依赖）
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_FILTER,
 *       useClass: AllExceptionsFilter,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 */
export const UseFilters = (...filters: (ExceptionFilter | Function)[]) =>
  addExceptionFiltersMetadata(...filters);

/**
 * 添加异常过滤器元数据的内部实现
 *
 * @param filters 过滤器列表
 * @returns 装饰器函数
 */
function addExceptionFiltersMetadata(
  ...filters: (Function | ExceptionFilter)[]
): MethodDecorator & ClassDecorator {
  return (
    target: any,
    key?: string | symbol,
    descriptor?: TypedPropertyDescriptor<any>,
  ) => {
    // 验证函数: 检查传入的过滤器是否有效
    // 有效的过滤器必须是函数（类）或具有 catch 方法的对象（实例）
    const isFilterValid = <T extends Function | Record<string, any>>(
      filter: T,
    ) => filter && (isFunction(filter) || isFunction(filter.catch));

    // 判断是方法装饰器还是类装饰器
    if (descriptor) {
      // === 方法装饰器模式 ===

      // 验证所有传入的过滤器
      validateEach(
        target.constructor,
        filters,
        isFilterValid,
        '@UseFilters',
        'filter',
      );

      // 将过滤器添加到方法的元数据中（追加模式）
      extendArrayMetadata(
        EXCEPTION_FILTERS_METADATA,
        filters,
        descriptor.value,
      );
      return descriptor;
    }

    // === 类装饰器模式 ===

    // 验证所有传入的过滤器
    validateEach(target, filters, isFilterValid, '@UseFilters', 'filter');

    // 将过滤器添加到类的元数据中（追加模式）
    extendArrayMetadata(EXCEPTION_FILTERS_METADATA, filters, target);
    return target;
  };
}
