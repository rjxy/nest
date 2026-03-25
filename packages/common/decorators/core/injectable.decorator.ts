/**
 * @fileoverview Injectable 装饰器
 *
 * 这是 NestJS 依赖注入系统的核心装饰器之一。
 * 任何需要被 IoC 容器管理的类都必须使用 @Injectable() 装饰。
 *
 * 核心概念:
 * - Provider（提供者）: NestJS 中可被注入的类的统称
 * - 依赖注入（DI）: 一种设计模式，由容器负责创建和管理对象的依赖关系
 * - 控制反转（IoC）: 将对象的创建权交给框架，而不是手动 new
 *
 * 元数据存储:
 * - INJECTABLE_WATERMARK: 标记该类是一个可注入的 Provider
 * - SCOPE_OPTIONS_METADATA: 存储作用域配置（单例/请求/瞬态）
 */

import { uid } from 'uid';
import { INJECTABLE_WATERMARK, SCOPE_OPTIONS_METADATA } from '../../constants';
import { ScopeOptions } from '../../interfaces/scope-options.interface';
import { Type } from '../../interfaces/type.interface';

/**
 * Injectable 装饰器的配置选项
 *
 * 用于定义 Provider 的注入作用域（Scope）
 *
 * 作用域类型:
 * - DEFAULT (单例): 整个应用共享一个实例（默认值）
 * - REQUEST: 每个请求创建一个新实例
 * - TRANSIENT: 每次注入都创建新实例
 *
 * @example
 * ```typescript
 * // 单例模式（默认）- 整个应用共享同一个实例
 * @Injectable()
 * class SingletonService {}
 *
 * // 请求作用域 - 每个 HTTP 请求创建新实例
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestScopedService {}
 *
 * // 瞬态作用域 - 每次注入都是新实例
 * @Injectable({ scope: Scope.TRANSIENT })
 * class TransientService {}
 * ```
 */
export type InjectableOptions = ScopeOptions;

/**
 * @Injectable() 装饰器
 *
 * 将一个类标记为 NestJS 的 Provider（提供者），使其可以被依赖注入系统管理。
 * 这是 NestJS IoC 容器能够识别和管理类的前提条件。
 *
 * 工作原理:
 * 1. 使用 Reflect.defineMetadata 在类上存储元数据
 * 2. INJECTABLE_WATERMARK 标记表示"这是一个可注入的类"
 * 3. SCOPE_OPTIONS_METADATA 存储作用域配置
 * 4. IoC 容器在启动时扫描这些元数据，构建依赖关系图
 *
 * 可见性规则（Provider 可见性）:
 * - 在同一模块中定义的 Provider 可以直接注入
 * - 跨模块注入需要：导出 Provider -> 导入该模块
 * - 使用 @Global() 的模块中的 Provider 全局可见
 *
 * @param options 可选配置，用于指定 Provider 的作用域
 * @returns ClassDecorator 类装饰器函数
 *
 * @example
 * ```typescript
 * // 基础用法 - 创建一个可注入的服务
 * @Injectable()
 * export class CatsService {
 *   private readonly cats: Cat[] = [];
 *
 *   findAll(): Cat[] {
 *     return this.cats;
 *   }
 * }
 *
 * // 在控制器中注入使用
 * @Controller('cats')
 * export class CatsController {
 *   // 构造函数注入 - NestJS 会自动创建 CatsService 实例
 *   constructor(private readonly catsService: CatsService) {}
 *
 *   @Get()
 *   findAll(): Cat[] {
 *     return this.catsService.findAll();
 *   }
 * }
 *
 * // 在模块中注册 Provider
 * @Module({
 *   controllers: [CatsController],
 *   providers: [CatsService],  // 必须在这里注册
 * })
 * export class CatsModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 进阶用法 - 配合自定义 Provider
 * @Injectable()
 * class ConfigService {
 *   get(key: string): string {
 *     return process.env[key];
 *   }
 * }
 *
 * // 使用工厂函数创建 Provider
 * @Module({
 *   providers: [
 *     {
 *       provide: 'DATABASE_CONNECTION',
 *       useFactory: (config: ConfigService) => {
 *         return createConnection(config.get('DATABASE_URL'));
 *       },
 *       inject: [ConfigService],
 *     },
 *     ConfigService,
 *   ],
 * })
 * export class DatabaseModule {}
 * ```
 */
export function Injectable(options?: InjectableOptions): ClassDecorator {
  return (target: object) => {
    // 在目标类上定义 INJECTABLE_WATERMARK 元数据，值为 true
    // 这告诉 IoC 容器"这个类是可注入的"
    Reflect.defineMetadata(INJECTABLE_WATERMARK, true, target);

    // 存储作用域选项（如果有的话）
    // IoC 容器会根据这个配置决定如何管理实例的生命周期
    Reflect.defineMetadata(SCOPE_OPTIONS_METADATA, options, target);
  };
}

/**
 * mixin 工具函数
 *
 * 用于创建动态的、可复用的混入类（Mixin Class）。
 * 主要用于高阶函数模式，允许在运行时动态创建可注入的类。
 *
 * 工作原理:
 * 1. 为混入类生成唯一的名称（使用 uid 库）
 * 2. 自动应用 @Injectable() 装饰器
 * 3. 返回处理后的类
 *
 * 使用场景:
 * - 创建参数化的 Guard、Interceptor、Pipe
 * - 动态生成带有配置的 Provider
 * - 避免类名冲突（每个实例都有唯一名称）
 *
 * @param mixinClass 需要转换为 mixin 的类
 * @returns 处理后的可注入类
 *
 * @example
 * ```typescript
 * // 创建一个参数化的 Guard
 * function RolesGuard(roles: string[]) {
 *   class RolesGuardMixin implements CanActivate {
 *     canActivate(context: ExecutionContext): boolean {
 *       const request = context.switchToHttp().getRequest();
 *       const user = request.user;
 *       return roles.some(role => user.roles.includes(role));
 *     }
 *   }
 *   return mixin(RolesGuardMixin);
 * }
 *
 * // 使用
 * @Controller('admin')
 * @UseGuards(RolesGuard(['admin', 'superuser']))
 * export class AdminController {}
 * ```
 *
 * @example
 * ```typescript
 * // 创建一个参数化的 Interceptor
 * function TimeoutInterceptor(timeout: number) {
 *   class TimeoutInterceptorMixin implements NestInterceptor {
 *     intercept(context: ExecutionContext, next: CallHandler) {
 *       return next.handle().pipe(
 *         timeout(timeout),
 *         catchError(err => {
 *           if (err instanceof TimeoutError) {
 *             throw new RequestTimeoutException();
 *           }
 *           throw err;
 *         }),
 *       );
 *     }
 *   }
 *   return mixin(TimeoutInterceptorMixin);
 * }
 *
 * // 使用不同超时时间
 * @Get('fast')
 * @UseInterceptors(TimeoutInterceptor(1000))
 * fastEndpoint() {}
 *
 * @Get('slow')
 * @UseInterceptors(TimeoutInterceptor(30000))
 * slowEndpoint() {}
 * ```
 */
export function mixin<T>(mixinClass: Type<T>) {
  // 为混入类生成唯一名称，避免类名冲突
  // 这对于 IoC 容器正确区分不同的混入实例很重要
  Object.defineProperty(mixinClass, 'name', {
    value: uid(21),
  });

  // 自动应用 Injectable 装饰器
  Injectable()(mixinClass);

  return mixinClass;
}
