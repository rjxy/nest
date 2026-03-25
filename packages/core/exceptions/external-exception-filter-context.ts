/**
 * 外部异常过滤器上下文模块
 *
 * 本模块提供了为非 HTTP 场景（如微服务、WebSocket、GraphQL 等）创建异常过滤器上下文的能力。
 * ExternalExceptionFilterContext 继承自 BaseExceptionFilterContext，
 * 专门用于处理"外部"（非标准 HTTP）请求的异常过滤。
 *
 * 应用场景：
 * - 微服务通信（TCP、Redis、RabbitMQ、Kafka 等）
 * - WebSocket 网关
 * - GraphQL 解析器
 * - 其他非 HTTP 协议的请求处理
 *
 * 与 HTTP 异常处理的区别：
 * - HTTP 使用 ExceptionsHandler + BaseExceptionFilter
 * - 外部场景使用 ExternalExceptionsHandler + ExternalExceptionFilter
 *
 * 使用示例：
 *
 * ```typescript
 * // 定义微服务异常过滤器
 * @Catch(RpcException)
 * export class RpcExceptionFilter implements ExceptionFilter {
 *   catch(exception: RpcException, host: ArgumentsHost) {
 *     const ctx = host.switchToRpc();
 *     const data = ctx.getData();
 *
 *     // 返回错误响应给微服务客户端
 *     return throwError(() => exception.getError());
 *   }
 * }
 *
 * // 在微服务控制器中使用
 * @UseFilters(RpcExceptionFilter)
 * @Controller()
 * export class MathController {
 *   @MessagePattern({ cmd: 'sum' })
 *   sum(data: number[]): number {
 *     if (!Array.isArray(data)) {
 *       throw new RpcException('数据必须是数组');
 *     }
 *     return data.reduce((a, b) => a + b, 0);
 *   }
 * }
 * ```
 *
 * @module ExternalExceptionFilterContext
 */
import { EXCEPTION_FILTERS_METADATA } from '@nestjs/common/constants';
import { Controller } from '@nestjs/common/interfaces';
import { ExceptionFilterMetadata } from '@nestjs/common/interfaces/exceptions';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ApplicationConfig } from '../application-config';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { RouterProxyCallback } from '../router/router-proxy';
import { BaseExceptionFilterContext } from './base-exception-filter-context';
import { ExternalExceptionsHandler } from './external-exceptions-handler';

/**
 * 外部异常过滤器上下文类
 *
 * 为外部场景（微服务、WebSocket、GraphQL）创建异常过滤器处理器。
 * 它负责收集和组装应用于特定控制器方法的所有异常过滤器。
 *
 * 继承关系：
 * ExternalExceptionFilterContext -> BaseExceptionFilterContext -> ContextCreator
 *
 * 过滤器收集顺序（由近到远）：
 * 1. 方法级过滤器（@UseFilters 装饰在方法上）
 * 2. 控制器级过滤器（@UseFilters 装饰在类上）
 * 3. 全局过滤器（app.useGlobalFilters 注册）
 *
 * @example
 * // 框架内部使用（用户通常不直接使用此类）
 * const filterContext = new ExternalExceptionFilterContext(container, config);
 * const handler = filterContext.create(
 *   controllerInstance,
 *   methodCallback,
 *   moduleKey,
 * );
 * // handler 现在可以处理该方法抛出的异常
 */
export class ExternalExceptionFilterContext extends BaseExceptionFilterContext {
  /**
   * 构造函数
   * @param container NestJS 依赖注入容器
   * @param config 应用配置，用于获取全局过滤器
   */
  constructor(
    container: NestContainer,
    private readonly config?: ApplicationConfig,
  ) {
    super(container);
  }

  /**
   * 创建异常处理器
   *
   * 为指定的控制器方法创建一个 ExternalExceptionsHandler 实例。
   * 该处理器包含了所有应用于该方法的异常过滤器（方法级 + 控制器级 + 全局）。
   *
   * @param instance 控制器实例
   * @param callback 路由处理器回调函数
   * @param module 模块标识符
   * @param contextId 上下文 ID，用于请求作用域
   * @param inquirerId 查询者 ID，用于瞬态作用域
   * @returns 配置好的 ExternalExceptionsHandler 实例
   *
   * @example
   * // 创建一个包含自定义过滤器的处理器
   * const handler = filterContext.create(
   *   mathController,
   *   mathController.sum,
   *   'MathModule',
   * );
   *
   * // 处理异常
   * try {
   *   await mathController.sum(data);
   * } catch (error) {
   *   handler.next(error, argumentsHost);
   * }
   */
  public create(
    instance: Controller,
    callback: RouterProxyCallback,
    module: string,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): ExternalExceptionsHandler {
    this.moduleContext = module;

    const exceptionHandler = new ExternalExceptionsHandler();
    const filters = this.createContext<ExceptionFilterMetadata[]>(
      instance,
      callback,
      EXCEPTION_FILTERS_METADATA,
      contextId,
      inquirerId,
    );
    if (isEmpty(filters)) {
      return exceptionHandler;
    }
    exceptionHandler.setCustomFilters(filters.reverse());
    return exceptionHandler;
  }

  /**
   * 获取全局过滤器元数据
   *
   * 从应用配置中获取全局注册的异常过滤器。
   * 支持两种类型的全局过滤器：
   * 1. 静态全局过滤器（通过 app.useGlobalFilters 注册）
   * 2. 请求作用域全局过滤器（通过 APP_FILTER 令牌注册）
   *
   * @template T 返回类型
   * @param contextId 上下文 ID
   * @param inquirerId 查询者 ID
   * @returns 全局过滤器数组
   *
   * @example
   * // 注册全局过滤器的两种方式
   *
   * // 方式1：直接注册（静态作用域）
   * const app = await NestFactory.create(AppModule);
   * app.useGlobalFilters(new AllExceptionsFilter());
   *
   * // 方式2：通过提供者注册（支持依赖注入）
   * @Module({
   *   providers: [
   *     {
   *       provide: APP_FILTER,
   *       useClass: AllExceptionsFilter,
   *     },
   *   ],
   * })
   * export class AppModule {}
   *
   * // 获取所有全局过滤器
   * const globalFilters = context.getGlobalMetadata();
   */
  public getGlobalMetadata<T extends any[]>(
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): T {
    if (!this.config) {
      return [] as any[] as T;
    }
    const globalFilters = this.config.getGlobalFilters() as T;
    if (contextId === STATIC_CONTEXT && !inquirerId) {
      return globalFilters;
    }
    const scopedFilterWrappers =
      this.config.getGlobalRequestFilters() as InstanceWrapper[];
    const scopedFilters = iterate(scopedFilterWrappers)
      .map(wrapper => wrapper.getInstanceByContextId(contextId, inquirerId))
      .filter(host => !!host)
      .map(host => host.instance)
      .toArray();

    return globalFilters.concat(scopedFilters) as T;
  }
}
