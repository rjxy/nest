/**
 * 拦截器上下文创建器模块
 *
 * @module InterceptorsContextCreator
 *
 * @description
 * InterceptorsContextCreator 负责收集、解析和实例化拦截器。
 * 它从控制器、方法装饰器和全局配置中提取拦截器元数据，
 * 并创建可执行的拦截器实例数组。
 *
 * @example
 * // 拦截器的三种注册方式
 *
 * // 1. 方法级别拦截器
 * @Get()
 * @UseInterceptors(LoggingInterceptor)
 * findAll() { ... }
 *
 * // 2. 控制器级别拦截器
 * @Controller('users')
 * @UseInterceptors(LoggingInterceptor)
 * export class UsersController { ... }
 *
 * // 3. 全局拦截器
 * app.useGlobalInterceptors(new LoggingInterceptor());
 */
import { INTERCEPTORS_METADATA } from '@nestjs/common/constants';
import { Controller, NestInterceptor, Type } from '@nestjs/common/interfaces';
import { isEmpty, isFunction } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ApplicationConfig } from '../application-config';
import { ContextCreator } from '../helpers/context-creator';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';

/**
 * 拦截器上下文创建器类
 *
 * 继承自 ContextCreator，负责从元数据中提取拦截器并创建实例。
 * 这是 NestJS 框架内部使用的核心类。
 *
 * @class InterceptorsContextCreator
 * @extends ContextCreator
 *
 * @description
 * 主要职责：
 * 1. 从装饰器元数据中提取拦截器
 * 2. 解析拦截器类并从 DI 容器获取实例
 * 3. 合并全局拦截器和局部拦截器
 * 4. 支持请求作用域的拦截器
 *
 * @example
 * // 框架内部使用示例（用户通常不直接使用此类）
 * const creator = new InterceptorsContextCreator(container, config);
 *
 * // 获取某个路由的所有拦截器
 * const interceptors = creator.create(
 *   controllerInstance,
 *   handlerMethod,
 *   'UsersModule'
 * );
 */
export class InterceptorsContextCreator extends ContextCreator {
  /**
   * 当前模块上下文标识符
   * 用于从正确的模块中获取拦截器实例
   */
  private moduleContext: string;

  /**
   * 构造函数
   *
   * @param {NestContainer} container - NestJS 依赖注入容器
   * @param {ApplicationConfig} [config] - 应用配置（包含全局拦截器）
   */
  constructor(
    private readonly container: NestContainer,
    private readonly config?: ApplicationConfig,
  ) {
    super();
  }

  /**
   * 创建拦截器数组
   *
   * 从控制器实例和处理方法上提取拦截器元数据，
   * 并返回已实例化的拦截器数组。
   *
   * @param {Controller} instance - 控制器实例
   * @param {Function} callback - 路由处理方法
   * @param {string} module - 模块标识符
   * @param {ContextId} [contextId=STATIC_CONTEXT] - 上下文 ID（用于请求作用域）
   * @param {string} [inquirerId] - 查询者 ID（用于瞬态作用域）
   *
   * @returns {NestInterceptor[]} 拦截器实例数组
   *
   * @description
   * 该方法会按以下顺序合并拦截器：
   * 1. 全局拦截器
   * 2. 控制器级别拦截器
   * 3. 方法级别拦截器
   *
   * @example
   * // 假设有以下配置
   * // 全局: GlobalInterceptor
   * // 控制器: ControllerInterceptor
   * // 方法: MethodInterceptor
   *
   * // 返回顺序: [GlobalInterceptor, ControllerInterceptor, MethodInterceptor]
   * const interceptors = creator.create(controller, handler, 'AppModule');
   */
  public create(
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
    module: string,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): NestInterceptor[] {
    // 设置当前模块上下文，用于后续从正确的模块获取拦截器实例
    this.moduleContext = module;

    // 调用父类方法创建拦截器上下文
    return this.createContext(
      instance,
      callback,
      INTERCEPTORS_METADATA,
      contextId,
      inquirerId,
    );
  }

  /**
   * 创建具体的拦截器实例数组
   *
   * 将元数据中的拦截器类/实例转换为可执行的拦截器实例。
   *
   * @template T - 元数据数组类型
   * @template R - 返回数组类型
   *
   * @param {T} metadata - 拦截器元数据数组（可能包含类或实例）
   * @param {ContextId} [contextId=STATIC_CONTEXT] - 上下文 ID
   * @param {string} [inquirerId] - 查询者 ID
   *
   * @returns {R} 拦截器实例数组
   *
   * @description
   * 处理流程：
   * 1. 过滤有效的拦截器（有 name 属性的类或有 intercept 方法的实例）
   * 2. 通过 getInterceptorInstance 获取实例
   * 3. 再次过滤，确保实例有 intercept 方法
   *
   * @example
   * // 元数据可能的形式
   * const metadata = [
   *   LoggingInterceptor,            // 类引用
   *   new CacheInterceptor(),        // 实例
   *   { intercept: () => {} }        // 对象字面量
   * ];
   */
  public createConcreteContext<T extends any[], R extends any[]>(
    metadata: T,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): R {
    // 如果没有元数据，返回空数组
    if (isEmpty(metadata)) {
      return [] as any[] as R;
    }

    return iterate(metadata)
      // 过滤有效的拦截器：必须有 name（类）或 intercept 方法（实例）
      .filter(
        interceptor =>
          interceptor && (interceptor.name || interceptor.intercept),
      )
      // 获取拦截器实例
      .map(
        interceptor =>
          this.getInterceptorInstance(interceptor, contextId, inquirerId)!,
      )
      // 确保实例有 intercept 方法
      .filter((interceptor: NestInterceptor) =>
        interceptor ? isFunction(interceptor.intercept) : false,
      )
      .toArray() as R;
  }

  /**
   * 获取拦截器实例
   *
   * 根据传入的拦截器类型（类或实例）返回可用的拦截器实例。
   *
   * @param {Function | NestInterceptor} metatype - 拦截器类或实例
   * @param {ContextId} [contextId=STATIC_CONTEXT] - 上下文 ID
   * @param {string} [inquirerId] - 查询者 ID
   *
   * @returns {NestInterceptor | null} 拦截器实例或 null
   *
   * @description
   * 处理逻辑：
   * 1. 如果已经是实例（有 intercept 方法），直接返回
   * 2. 如果是类，从 DI 容器中获取实例
   * 3. 支持请求作用域和瞬态作用域的拦截器
   *
   * @example
   * // 直接使用实例
   * @UseInterceptors(new CacheInterceptor())
   *
   * // 使用类（框架会自动实例化）
   * @UseInterceptors(CacheInterceptor)
   */
  public getInterceptorInstance(
    metatype: Function | NestInterceptor,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): NestInterceptor | null {
    // 检查是否已经是实例（有 intercept 方法）
    const isObject = !!(metatype as NestInterceptor).intercept;
    if (isObject) {
      return metatype as NestInterceptor;
    }

    // 从容器获取实例包装器
    const instanceWrapper = this.getInstanceByMetatype(
      metatype as Type<unknown>,
    );
    if (!instanceWrapper) {
      return null;
    }

    // 根据上下文 ID 获取对应的实例
    const instanceHost = instanceWrapper.getInstanceByContextId(
      this.getContextId(contextId, instanceWrapper),
      inquirerId,
    );

    return instanceHost && instanceHost.instance;
  }

  /**
   * 根据元类型获取实例包装器
   *
   * 从当前模块的 injectables 集合中查找拦截器的实例包装器。
   *
   * @param {Type<unknown>} metatype - 拦截器类
   *
   * @returns {InstanceWrapper | undefined} 实例包装器或 undefined
   *
   * @description
   * 查找流程：
   * 1. 获取所有模块集合
   * 2. 找到当前模块引用
   * 3. 从模块的 injectables 中获取拦截器包装器
   *
   * 注意：拦截器必须在模块的 providers 中注册才能被找到。
   *
   * @example
   * // 模块中注册拦截器
   * @Module({
   *   providers: [LoggingInterceptor],
   * })
   * export class AppModule {}
   */
  public getInstanceByMetatype(
    metatype: Type<unknown>,
  ): InstanceWrapper | undefined {
    // 如果没有模块上下文，无法查找
    if (!this.moduleContext) {
      return;
    }

    // 获取所有模块
    const collection = this.container.getModules();
    // 获取当前模块引用
    const moduleRef = collection.get(this.moduleContext);
    if (!moduleRef) {
      return;
    }

    // 从模块的 injectables 中获取拦截器
    return moduleRef.injectables.get(metatype);
  }

  /**
   * 获取全局拦截器元数据
   *
   * 返回通过 app.useGlobalInterceptors() 注册的全局拦截器。
   *
   * @template T - 返回数组类型
   *
   * @param {ContextId} [contextId=STATIC_CONTEXT] - 上下文 ID
   * @param {string} [inquirerId] - 查询者 ID
   *
   * @returns {T} 全局拦截器数组
   *
   * @description
   * 全局拦截器的两种注册方式：
   *
   * 1. 直接实例化（静态作用域）：
   *    app.useGlobalInterceptors(new LoggingInterceptor());
   *
   * 2. 通过模块注册（支持依赖注入）：
   *    @Module({
   *      providers: [{
   *        provide: APP_INTERCEPTOR,
   *        useClass: LoggingInterceptor,
   *      }]
   *    })
   *
   * @example
   * // 方式一：直接实例化（无法使用依赖注入）
   * const app = await NestFactory.create(AppModule);
   * app.useGlobalInterceptors(new LoggingInterceptor());
   *
   * @example
   * // 方式二：通过模块注册（可以使用依赖注入）
   * import { APP_INTERCEPTOR } from '@nestjs/core';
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
   */
  public getGlobalMetadata<T extends unknown[]>(
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): T {
    // 如果没有配置，返回空数组
    if (!this.config) {
      return [] as unknown[] as T;
    }

    // 获取全局拦截器（直接实例化的）
    const globalInterceptors = this.config.getGlobalInterceptors() as T;

    // 对于静态上下文且没有查询者，直接返回全局拦截器
    if (contextId === STATIC_CONTEXT && !inquirerId) {
      return globalInterceptors;
    }

    // 获取请求作用域的全局拦截器（通过 APP_INTERCEPTOR 注册的）
    const scopedInterceptorWrappers =
      this.config.getGlobalRequestInterceptors() as InstanceWrapper[];

    // 根据上下文 ID 获取对应的实例
    const scopedInterceptors = iterate(scopedInterceptorWrappers)
      .map(wrapper =>
        wrapper.getInstanceByContextId(
          this.getContextId(contextId, wrapper),
          inquirerId,
        ),
      )
      .filter(host => !!host)
      .map(host => host.instance)
      .toArray();

    // 合并静态全局拦截器和作用域拦截器
    return globalInterceptors.concat(scopedInterceptors) as T;
  }
}
