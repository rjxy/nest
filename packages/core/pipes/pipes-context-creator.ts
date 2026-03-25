/**
 * @fileoverview 管道上下文创建器
 * @module @nestjs/core/pipes/pipes-context-creator
 *
 * 该文件提供了 PipesContextCreator 类，负责在特定上下文中创建和管理管道实例。
 * 它是 NestJS 依赖注入系统与管道系统之间的桥梁，确保管道能够正确获取依赖。
 *
 * 核心职责：
 * 1. 从元数据中提取管道配置
 * 2. 创建管道实例（支持类和已实例化对象）
 * 3. 管理全局管道和模块级别管道
 * 4. 支持请求作用域的管道实例化
 *
 * 管道作用域层级（优先级从低到高）：
 * 1. 全局管道 - 通过 app.useGlobalPipes() 注册
 * 2. 控制器级别管道 - 通过 @UsePipes() 装饰控制器
 * 3. 方法级别管道 - 通过 @UsePipes() 装饰方法
 * 4. 参数级别管道 - 通过参数装饰器指定
 *
 * @example 不同作用域的管道配置
 * ```typescript
 * // 1. 全局管道
 * const app = await NestFactory.create(AppModule);
 * app.useGlobalPipes(new ValidationPipe());
 *
 * // 2. 控制器级别管道
 * @Controller('users')
 * @UsePipes(new TrimPipe())
 * export class UsersController {
 *   // 3. 方法级别管道
 *   @Post()
 *   @UsePipes(new ValidationPipe())
 *   create(@Body() dto: CreateUserDto) { }
 *
 *   // 4. 参数级别管道
 *   @Get(':id')
 *   findOne(@Param('id', ParseIntPipe) id: number) { }
 * }
 * ```
 */

import { PIPES_METADATA } from '@nestjs/common/constants';
import { Controller, PipeTransform, Type } from '@nestjs/common/interfaces';
import { isEmpty, isFunction } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ApplicationConfig } from '../application-config';
import { ContextCreator } from '../helpers/context-creator';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';

/**
 * 管道上下文创建器类
 *
 * 继承自 ContextCreator，专门用于创建和管理管道实例。
 * 支持从元数据中提取管道配置，并处理管道的依赖注入。
 *
 * @example 理解管道的创建和执行流程
 * ```typescript
 * // 当请求到达时，NestJS 内部流程：
 * // 1. PipesContextCreator.create() 被调用
 * // 2. 从控制器/方法元数据中提取管道配置
 * // 3. 获取全局管道并合并
 * // 4. 为每个管道创建实例（如果是类）或直接使用（如果是对象）
 * // 5. 返回管道数组供 PipesConsumer 执行
 * ```
 *
 * @example 请求作用域管道示例
 * ```typescript
 * import { Injectable, Scope, PipeTransform } from '@nestjs/common';
 *
 * // 请求作用域的管道 - 每个请求创建新实例
 * @Injectable({ scope: Scope.REQUEST })
 * export class RequestScopedPipe implements PipeTransform {
 *   constructor(private readonly request: Request) {
 *     // 可以注入请求对象
 *   }
 *
 *   transform(value: any) {
 *     // 可以访问请求上下文
 *     console.log('请求路径:', this.request.url);
 *     return value;
 *   }
 * }
 * ```
 */
export class PipesContextCreator extends ContextCreator {
  /**
   * 当前模块上下文标识
   * 用于在正确的模块中查找管道实例
   */
  private moduleContext: string;

  /**
   * 创建管道上下文创建器实例
   *
   * @param container - NestJS 依赖注入容器，用于获取管道实例
   * @param config - 应用配置，包含全局管道配置
   *
   * @example
   * ```typescript
   * // NestJS 内部创建方式
   * const pipesContextCreator = new PipesContextCreator(
   *   nestContainer,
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
   * 创建管道上下文
   *
   * 根据控制器实例和回调方法，提取相关的管道元数据并创建管道实例数组。
   *
   * @param instance - 控制器实例
   * @param callback - 控制器方法（路由处理函数）
   * @param moduleKey - 模块标识符
   * @param contextId - 上下文ID，用于请求作用域（默认为静态上下文）
   * @param inquirerId - 查询者ID，用于追踪依赖关系
   * @returns 管道实例数组
   *
   * @example
   * ```typescript
   * // NestJS 内部调用示例
   * const pipes = pipesContextCreator.create(
   *   usersController,           // 控制器实例
   *   usersController.findOne,   // 路由方法
   *   'UsersModule',             // 模块标识
   * );
   * // 返回: [ValidationPipe实例, ParseIntPipe实例, ...]
   * ```
   */
  public create(
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
    moduleKey: string,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): PipeTransform[] {
    this.moduleContext = moduleKey;
    return this.createContext(
      instance,
      callback,
      PIPES_METADATA,
      contextId,
      inquirerId,
    );
  }

  /**
   * 创建具体的管道上下文
   *
   * 从元数据数组中提取有效的管道配置，并创建对应的管道实例。
   * 支持两种形式的管道配置：
   * - 管道类（需要实例化）
   * - 管道实例（直接使用）
   *
   * @template T - 输入元数据数组类型
   * @template R - 返回的管道实例数组类型
   * @param metadata - 管道元数据数组（类或实例）
   * @param contextId - 上下文ID
   * @param inquirerId - 查询者ID
   * @returns 管道实例数组
   *
   * @example 两种管道配置方式
   * ```typescript
   * // 方式一：传递管道类（NestJS 会自动实例化并注入依赖）
   * @UsePipes(ValidationPipe)
   * create(@Body() dto: CreateUserDto) { }
   *
   * // 方式二：传递管道实例（直接使用，可配置选项）
   * @UsePipes(new ValidationPipe({ whitelist: true }))
   * create(@Body() dto: CreateUserDto) { }
   * ```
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
      .filter((pipe: any) => pipe && (pipe.name || pipe.transform))
      .map(pipe => this.getPipeInstance(pipe, contextId, inquirerId))
      .filter(pipe => !!pipe && pipe.transform && isFunction(pipe.transform))
      .toArray() as R;
  }

  /**
   * 获取管道实例
   *
   * 如果传入的是已实例化的对象（具有 transform 方法），直接返回。
   * 如果传入的是类，则从依赖注入容器中获取实例。
   *
   * @param pipe - 管道类或管道实例
   * @param contextId - 上下文ID
   * @param inquirerId - 查询者ID
   * @returns 管道实例，如果无法获取则返回 null
   *
   * @example 内部实例化逻辑
   * ```typescript
   * // 情况1：传入管道实例
   * const instance = pipesContextCreator.getPipeInstance(
   *   new ValidationPipe({ whitelist: true })
   * );
   * // 直接返回该实例
   *
   * // 情况2：传入管道类
   * const instance = pipesContextCreator.getPipeInstance(ValidationPipe);
   * // 从 DI 容器中获取实例，自动注入依赖
   * ```
   */
  public getPipeInstance(
    pipe: Function | PipeTransform,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): PipeTransform | null {
    const isObject = !!(pipe as PipeTransform).transform;
    if (isObject) {
      return pipe as PipeTransform;
    }
    const instanceWrapper = this.getInstanceByMetatype(pipe as Type<unknown>);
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
   * 根据元类型从容器中获取实例包装器
   *
   * 在当前模块的 injectables 集合中查找对应的管道实例包装器。
   * 这意味着管道类需要在模块的 providers 中声明才能被注入。
   *
   * @param metatype - 管道类（构造函数）
   * @returns 实例包装器，如果未找到则返回 undefined
   *
   * @example 管道的模块注册
   * ```typescript
   * // 要使用依赖注入的管道，需要在模块中注册
   * @Module({
   *   providers: [
   *     ValidationPipe,      // 注册为 provider
   *     CustomPipe,          // 自定义管道
   *   ],
   * })
   * export class AppModule {}
   * ```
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
   * 获取全局管道元数据
   *
   * 返回应用级别的全局管道，包括：
   * - 通过 app.useGlobalPipes() 注册的管道
   * - 通过 APP_PIPE 令牌注册的请求作用域管道
   *
   * @template T - 返回的管道数组类型
   * @param contextId - 上下文ID
   * @param inquirerId - 查询者ID
   * @returns 全局管道实例数组
   *
   * @example 全局管道的两种注册方式
   * ```typescript
   * // 方式一：在 main.ts 中直接注册（单例）
   * const app = await NestFactory.create(AppModule);
   * app.useGlobalPipes(new ValidationPipe());
   *
   * // 方式二：通过 APP_PIPE 令牌注册（支持依赖注入和作用域）
   * @Module({
   *   providers: [
   *     {
   *       provide: APP_PIPE,
   *       useClass: ValidationPipe,
   *       // 可以指定作用域
   *       // scope: Scope.REQUEST
   *     },
   *   ],
   * })
   * export class AppModule {}
   * ```
   *
   * @example 请求作用域的全局管道
   * ```typescript
   * // 使用 APP_PIPE 注册请求作用域管道
   * @Module({
   *   providers: [
   *     {
   *       provide: APP_PIPE,
   *       useFactory: (request: Request) => {
   *         return new CustomPipe(request);
   *       },
   *       inject: [REQUEST],
   *       scope: Scope.REQUEST,
   *     },
   *   ],
   * })
   * export class AppModule {}
   * ```
   */
  public getGlobalMetadata<T extends unknown[]>(
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): T {
    if (!this.config) {
      return [] as unknown[] as T;
    }
    const globalPipes = this.config.getGlobalPipes() as T;
    if (contextId === STATIC_CONTEXT && !inquirerId) {
      return globalPipes;
    }
    const scopedPipeWrappers =
      this.config.getGlobalRequestPipes() as InstanceWrapper[];
    const scopedPipes = iterate(scopedPipeWrappers)
      .map(wrapper =>
        wrapper.getInstanceByContextId(
          this.getContextId(contextId, wrapper),
          inquirerId,
        ),
      )
      .filter(host => !!host)
      .map(host => host.instance)
      .toArray();

    return globalPipes.concat(scopedPipes) as T;
  }

  /**
   * 设置模块上下文
   *
   * 更新当前的模块上下文标识，用于在正确的模块中查找管道实例。
   *
   * @param context - 模块标识符
   *
   * @example
   * ```typescript
   * // 切换模块上下文
   * pipesContextCreator.setModuleContext('UsersModule');
   *
   * // 后续的 getInstanceByMetatype 调用将在 UsersModule 中查找
   * const pipe = pipesContextCreator.getInstanceByMetatype(CustomPipe);
   * ```
   */
  public setModuleContext(context: string) {
    this.moduleContext = context;
  }
}
