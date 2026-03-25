/**
 * 基础异常过滤器上下文模块
 *
 * 本模块提供了创建异常过滤器上下文的基础类。它继承自 ContextCreator，
 * 负责从控制器和方法的元数据中提取异常过滤器，并创建可执行的过滤器实例。
 *
 * 核心概念：
 * - 上下文创建器（ContextCreator）：提供创建各类上下文（过滤器、守卫、拦截器等）的基础能力
 * - 元数据（Metadata）：通过装饰器附加在类或方法上的额外信息
 * - InstanceWrapper：NestJS 依赖注入容器中包装实例的类
 *
 * 工作原理：
 * 1. 从装饰器元数据中获取异常过滤器列表
 * 2. 解析每个过滤器（可能是类引用或实例）
 * 3. 从依赖注入容器中获取过滤器实例
 * 4. 提取过滤器要捕获的异常类型
 * 5. 返回可执行的过滤器数组
 *
 * 使用示例：
 *
 * ```typescript
 * // 定义一个异常过滤器
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     const response = host.switchToHttp().getResponse();
 *     const status = exception.getStatus();
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       message: exception.message,
 *       timestamp: new Date().toISOString(),
 *     });
 *   }
 * }
 *
 * // 在控制器上使用
 * @UseFilters(HttpExceptionFilter)
 * @Controller('users')
 * export class UsersController {
 *   @Get()
 *   findAll() {
 *     throw new HttpException('禁止访问', HttpStatus.FORBIDDEN);
 *   }
 * }
 * ```
 *
 * @module BaseExceptionFilterContext
 */
import { FILTER_CATCH_EXCEPTIONS } from '@nestjs/common/constants';
import { Type } from '@nestjs/common/interfaces';
import { ExceptionFilter } from '@nestjs/common/interfaces/exceptions/exception-filter.interface';
import { isEmpty, isFunction } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ContextCreator } from '../helpers/context-creator';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';

/**
 * 基础异常过滤器上下文类
 *
 * 这是一个抽象基类，用于创建异常过滤器的执行上下文。
 * 它提供了从元数据创建具体过滤器实例的核心逻辑。
 *
 * 继承关系：
 * BaseExceptionFilterContext -> ContextCreator
 *
 * 主要职责：
 * 1. 解析异常过滤器元数据
 * 2. 获取过滤器实例（从 DI 容器或直接使用）
 * 3. 提取过滤器要捕获的异常类型列表
 *
 * @example
 * // 框架内部使用示例（用户通常不需要直接使用此类）
 * const context = new SomeFilterContext(container);
 * const filters = context.createConcreteContext(filterMetadata);
 * // filters 现在是一个包含 { func, exceptionMetatypes } 的数组
 */
export class BaseExceptionFilterContext extends ContextCreator {
  /**
   * 当前模块上下文标识
   * 用于在依赖注入容器中定位正确的模块作用域
   */
  protected moduleContext: string;

  /**
   * 构造函数
   * @param container NestJS 依赖注入容器，用于获取过滤器实例
   */
  constructor(private readonly container: NestContainer) {
    super();
  }

  /**
   * 创建具体的过滤器上下文
   *
   * 将元数据中的过滤器定义转换为可执行的过滤器数组。
   * 每个过滤器包含：
   * - func: 绑定了正确 this 上下文的 catch 方法
   * - exceptionMetatypes: 该过滤器要捕获的异常类型数组
   *
   * @template T 输入元数据类型
   * @template R 返回结果类型
   * @param metadata 过滤器元数据数组（可能是类引用或实例）
   * @param contextId 上下文 ID，用于请求作用域的过滤器
   * @param inquirerId 查询者 ID，用于瞬态作用域的追踪
   * @returns 解析后的过滤器数组
   *
   * @example
   * // 元数据处理流程
   * const metadata = [HttpExceptionFilter, new CustomFilter()];
   * const result = context.createConcreteContext(metadata);
   * // result = [
   * //   { func: [bound catch], exceptionMetatypes: [HttpException] },
   * //   { func: [bound catch], exceptionMetatypes: [CustomException] }
   * // ]
   */
  public createConcreteContext<T extends any[], R extends any[]>(
    metadata: T,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): R {
    if (isEmpty(metadata)) {
      return [] as any[] as R;
    }
    return iterate(metadata)
      .filter(
        instance => instance && (isFunction(instance.catch) || instance.name),
      )
      .map(filter => this.getFilterInstance(filter, contextId, inquirerId))
      .filter(item => !!item)
      .map(instance => ({
        func: instance!.catch.bind(instance),
        exceptionMetatypes: this.reflectCatchExceptions(instance!),
      }))
      .toArray() as R;
  }

  /**
   * 获取过滤器实例
   *
   * 根据传入的过滤器定义获取实际的过滤器实例。
   * 支持两种形式：
   * 1. 已实例化的对象（直接返回）
   * 2. 类引用（从 DI 容器获取实例）
   *
   * @param filter 过滤器类或过滤器实例
   * @param contextId 上下文 ID
   * @param inquirerId 查询者 ID
   * @returns 过滤器实例，如果找不到则返回 null
   *
   * @example
   * // 传入实例时直接返回
   * const instance = new HttpExceptionFilter();
   * context.getFilterInstance(instance); // 返回 instance
   *
   * @example
   * // 传入类引用时从容器获取
   * context.getFilterInstance(HttpExceptionFilter);
   * // 从 DI 容器中解析并返回 HttpExceptionFilter 实例
   */
  public getFilterInstance(
    filter: Function | ExceptionFilter,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): ExceptionFilter | null {
    const isObject = !!(filter as ExceptionFilter).catch;
    if (isObject) {
      return filter as ExceptionFilter;
    }
    const instanceWrapper = this.getInstanceByMetatype(filter as Type<unknown>);
    if (!instanceWrapper) {
      return null;
    }
    const instanceHost = instanceWrapper.getInstanceByContextId(
      this.getContextId(contextId, instanceWrapper),
      inquirerId,
    );
    return instanceHost && instanceHost.instance;
  }

  /**
   * 根据元类型获取实例包装器
   *
   * 从当前模块的 injectables 集合中查找指定类型的 InstanceWrapper。
   *
   * @param metatype 要查找的类型（类引用）
   * @returns 找到的 InstanceWrapper，如果不存在则返回 undefined
   *
   * @example
   * // 获取 HttpExceptionFilter 的包装器
   * const wrapper = context.getInstanceByMetatype(HttpExceptionFilter);
   * if (wrapper) {
   *   const instance = wrapper.instance;
   * }
   */
  public getInstanceByMetatype(
    metatype: Type<unknown>,
  ): InstanceWrapper | undefined {
    if (!this.moduleContext) {
      return;
    }
    const collection = this.container.getModules();
    const moduleRef = collection.get(this.moduleContext);
    if (!moduleRef) {
      return;
    }
    return moduleRef.injectables.get(metatype);
  }

  /**
   * 反射获取过滤器要捕获的异常类型
   *
   * 通过 Reflect API 获取 @Catch() 装饰器中指定的异常类型列表。
   * 这些类型决定了过滤器会处理哪些异常。
   *
   * @param instance 过滤器实例
   * @returns 异常类型数组
   *
   * @example
   * // 假设过滤器定义如下
   * @Catch(HttpException, CustomException)
   * export class MultiExceptionFilter implements ExceptionFilter {
   *   catch(exception: HttpException | CustomException, host: ArgumentsHost) {}
   * }
   *
   * // 反射结果
   * context.reflectCatchExceptions(filterInstance);
   * // 返回: [HttpException, CustomException]
   *
   * @example
   * // 没有指定类型的过滤器（捕获所有异常）
   * @Catch()
   * export class AllExceptionsFilter implements ExceptionFilter {
   *   catch(exception: unknown, host: ArgumentsHost) {}
   * }
   *
   * // 反射结果
   * context.reflectCatchExceptions(filterInstance);
   * // 返回: []（空数组表示捕获所有异常）
   */
  public reflectCatchExceptions(instance: ExceptionFilter): Type<any>[] {
    const prototype = Object.getPrototypeOf(instance);
    return (
      Reflect.getMetadata(FILTER_CATCH_EXCEPTIONS, prototype.constructor) || []
    );
  }
}
