/**
 * @fileoverview 守卫上下文创建器 - 负责收集和实例化守卫
 * @module @nestjs/core/guards/guards-context-creator
 *
 * 本文件实现了守卫的收集和实例化逻辑。
 * GuardsContextCreator 负责从装饰器元数据中提取守卫定义，
 * 并从依赖注入容器中获取或创建守卫实例。
 *
 * 守卫收集流程：
 * 1. 读取全局守卫配置
 * 2. 读取控制器级别的 @UseGuards() 装饰器
 * 3. 读取方法级别的 @UseGuards() 装饰器
 * 4. 合并所有守卫，按 全局 → 控制器 → 方法 的顺序排列
 *
 * @example 守卫的层级与优先级
 * ```
 * 全局守卫 (app.useGlobalGuards)
 *     ↓
 * 控制器守卫 (@UseGuards on Controller)
 *     ↓
 * 方法守卫 (@UseGuards on Method)
 *     ↓
 * 路由处理器执行
 * ```
 */

import { CanActivate } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Controller, Type } from '@nestjs/common/interfaces';
import { isEmpty, isFunction } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ApplicationConfig } from '../application-config';
import { ContextCreator } from '../helpers/context-creator';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';

/**
 * 守卫上下文创建器类
 *
 * 继承自 ContextCreator，专门用于处理守卫的收集、实例化和上下文创建。
 * 该类是连接装饰器系统和依赖注入系统的桥梁。
 *
 * @extends ContextCreator
 *
 * @example 守卫定义方式
 * ```typescript
 * // 方式1：使用类引用（推荐，支持依赖注入）
 * @UseGuards(AuthGuard)
 * @Controller('users')
 * export class UsersController {}
 *
 * // 方式2：使用实例（不支持依赖注入）
 * @UseGuards(new RateLimitGuard(100))
 * @Controller('api')
 * export class ApiController {}
 *
 * // 方式3：组合多个守卫
 * @UseGuards(AuthGuard, RoleGuard)
 * @Get('admin')
 * getAdminData() {}
 * ```
 *
 * @example 全局守卫注册
 * ```typescript
 * // 方式1：直接使用实例
 * const app = await NestFactory.create(AppModule);
 * app.useGlobalGuards(new AuthGuard());
 *
 * // 方式2：通过模块注册（支持依赖注入）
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
 */
export class GuardsContextCreator extends ContextCreator {
  /**
   * 当前模块上下文标识符
   *
   * 用于确定从哪个模块的依赖注入容器中获取守卫实例。
   * 这确保了守卫能正确访问其所在模块的依赖。
   */
  private moduleContext: string;

  /**
   * 构造函数
   *
   * @param container NestJS 依赖注入容器，用于获取守卫实例
   * @param config 应用配置，包含全局守卫注册信息
   *
   * @example 内部使用示例
   * ```typescript
   * // 框架内部创建
   * const guardsContextCreator = new GuardsContextCreator(
   *   container,
   *   applicationConfig
   * );
   * ```
   */
  constructor(
    private readonly container: NestContainer,
    private readonly config?: ApplicationConfig,
  ) {
    super();
  }

  /**
   * 创建守卫数组
   *
   * 这是主要的公共方法，用于获取特定控制器方法的所有适用守卫。
   * 它会合并全局守卫、控制器级守卫和方法级守卫。
   *
   * @param instance 控制器实例
   * @param callback 目标处理方法（控制器中的方法）
   * @param module 模块标识符
   * @param contextId 上下文 ID，用于请求作用域的守卫
   * @param inquirerId 查询者 ID，用于依赖解析
   * @returns CanActivate[] 守卫实例数组
   *
   * @example 守卫收集过程
   * ```typescript
   * // 假设有以下配置：
   * // 全局: GlobalAuthGuard
   * // 控制器: @UseGuards(ControllerGuard)
   * // 方法: @UseGuards(MethodGuard)
   *
   * // 返回的守卫数组顺序：
   * // [GlobalAuthGuard, ControllerGuard, MethodGuard]
   *
   * @Controller('users')
   * @UseGuards(ControllerGuard)
   * export class UsersController {
   *   @Get()
   *   @UseGuards(MethodGuard)
   *   findAll() {}
   * }
   * ```
   */
  public create(
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
    module: string,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): CanActivate[] {
    // 设置模块上下文，用于后续从正确的模块获取守卫实例
    this.moduleContext = module;

    // 调用父类方法创建上下文，传入守卫元数据键
    return this.createContext(
      instance,
      callback,
      GUARDS_METADATA,
      contextId,
      inquirerId,
    );
  }

  /**
   * 创建具体的守卫上下文
   *
   * 将元数据（守卫类或实例）转换为可用的守卫实例数组。
   * 处理守卫的实例化和验证。
   *
   * @template T 输入元数据类型
   * @template R 返回类型
   * @param metadata 守卫元数据数组（类引用或实例）
   * @param contextId 上下文 ID
   * @param inquirerId 查询者 ID
   * @returns R 守卫实例数组
   *
   * @example 元数据转换过程
   * ```typescript
   * // 输入元数据：
   * // [AuthGuard, new RateLimitGuard(), RoleGuard]
   *
   * // 处理流程：
   * // 1. AuthGuard（类） → 从 DI 容器获取实例
   * // 2. new RateLimitGuard()（实例） → 直接使用
   * // 3. RoleGuard（类） → 从 DI 容器获取实例
   *
   * // 输出：
   * // [authGuardInstance, rateLimitGuardInstance, roleGuardInstance]
   * ```
   */
  public createConcreteContext<T extends unknown[], R extends unknown[]>(
    metadata: T,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): R {
    // 如果没有守卫元数据，返回空数组
    if (isEmpty(metadata)) {
      return [] as unknown[] as R;
    }

    return iterate(metadata)
      // 过滤有效的守卫（有 name 属性的类或有 canActivate 方法的实例）
      .filter((guard: any) => guard && (guard.name || guard.canActivate))
      // 获取守卫实例
      .map(guard =>
        this.getGuardInstance(guard as Function, contextId, inquirerId),
      )
      // 确保实例有效且有 canActivate 方法
      .filter(
        (guard: CanActivate | null) => !!guard && isFunction(guard.canActivate),
      )
      .toArray() as R;
  }

  /**
   * 获取守卫实例
   *
   * 根据传入的元类型（类或实例）获取或返回守卫实例。
   * 如果是类引用，则从依赖注入容器中获取；如果已经是实例，则直接返回。
   *
   * @param metatype 守卫类或守卫实例
   * @param contextId 上下文 ID，用于处理请求作用域的守卫
   * @param inquirerId 查询者 ID
   * @returns CanActivate | null 守卫实例或 null
   *
   * @example 不同类型的处理
   * ```typescript
   * // 类引用：从 DI 容器获取
   * @UseGuards(AuthGuard)  // AuthGuard 是类引用
   *
   * // 实例：直接使用
   * @UseGuards(new CustomGuard(options))  // 已实例化的对象
   * ```
   */
  public getGuardInstance(
    metatype: Function | CanActivate,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): CanActivate | null {
    // 检查是否已经是实例（有 canActivate 方法）
    const isObject = !!(metatype as CanActivate).canActivate;
    if (isObject) {
      // 已经是实例，直接返回
      return metatype as CanActivate;
    }

    // 是类引用，需要从容器获取实例
    const instanceWrapper = this.getInstanceByMetatype(
      metatype as Type<unknown>,
    );
    if (!instanceWrapper) {
      return null;
    }

    // 根据上下文 ID 获取正确作用域的实例
    const instanceHost = instanceWrapper.getInstanceByContextId(
      this.getContextId(contextId, instanceWrapper),
      inquirerId,
    );
    return instanceHost && instanceHost.instance;
  }

  /**
   * 根据元类型获取实例包装器
   *
   * 从当前模块的可注入项（injectables）集合中查找守卫实例包装器。
   *
   * @param metatype 守卫类
   * @returns InstanceWrapper | undefined 实例包装器或 undefined
   *
   * @example 守卫注册与查找
   * ```typescript
   * // 守卫必须在模块中注册才能被找到
   * @Module({
   *   providers: [AuthGuard, RoleGuard],
   * })
   * export class AuthModule {}
   *
   * // 或使用 APP_GUARD 注册全局守卫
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
   */
  public getInstanceByMetatype(
    metatype: Type<unknown>,
  ): InstanceWrapper | undefined {
    // 如果没有模块上下文，无法查找
    if (!this.moduleContext) {
      return;
    }

    // 获取所有模块集合
    const collection = this.container.getModules();
    // 获取当前模块引用
    const moduleRef = collection.get(this.moduleContext);
    if (!moduleRef) {
      return;
    }

    // 从模块的 injectables 中获取守卫
    const injectables = moduleRef.injectables;
    return injectables.get(metatype);
  }

  /**
   * 获取全局元数据（全局守卫）
   *
   * 获取通过 app.useGlobalGuards() 或 APP_GUARD 注册的全局守卫。
   * 支持静态作用域和请求作用域的守卫。
   *
   * @template T 返回类型
   * @param contextId 上下文 ID
   * @param inquirerId 查询者 ID
   * @returns T 全局守卫数组
   *
   * @example 全局守卫的两种注册方式
   * ```typescript
   * // 方式1：app.useGlobalGuards()（静态作用域，不支持 DI）
   * const app = await NestFactory.create(AppModule);
   * app.useGlobalGuards(new AuthGuard());
   *
   * // 方式2：APP_GUARD（支持 DI 和请求作用域）
   * @Module({
   *   providers: [
   *     {
   *       provide: APP_GUARD,
   *       useClass: AuthGuard,  // 可以注入其他服务
   *       scope: Scope.REQUEST, // 支持请求作用域
   *     },
   *   ],
   * })
   * export class AppModule {}
   * ```
   *
   * @example 请求作用域守卫
   * ```typescript
   * @Injectable({ scope: Scope.REQUEST })
   * export class RequestScopedGuard implements CanActivate {
   *   constructor(private readonly request: Request) {}
   *
   *   canActivate(context: ExecutionContext): boolean {
   *     // 每个请求都会创建新的实例
   *     return this.validateRequest();
   *   }
   * }
   * ```
   */
  public getGlobalMetadata<T extends unknown[]>(
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): T {
    // 如果没有配置，返回空数组
    if (!this.config) {
      return [] as unknown[] as T;
    }

    // 获取静态注册的全局守卫
    const globalGuards = this.config.getGlobalGuards() as T;

    // 如果是静态上下文且没有查询者，直接返回静态守卫
    if (contextId === STATIC_CONTEXT && !inquirerId) {
      return globalGuards;
    }

    // 处理请求作用域的全局守卫
    const scopedGuardWrappers =
      this.config.getGlobalRequestGuards() as InstanceWrapper[];

    // 获取作用域守卫的实例
    const scopedGuards = iterate(scopedGuardWrappers)
      .map(wrapper =>
        wrapper.getInstanceByContextId(
          this.getContextId(contextId, wrapper),
          inquirerId,
        ),
      )
      .filter(host => !!host)
      .map(host => host.instance)
      .toArray();

    // 合并静态守卫和作用域守卫
    return globalGuards.concat(scopedGuards) as T;
  }
}
