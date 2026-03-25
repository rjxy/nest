/**
 * 内部核心模块
 *
 * InternalCoreModule 是 NestJS 框架的核心模块，提供框架内部使用的基础服务。
 * 这是一个全局模块，所有其他模块都可以访问它提供的服务。
 *
 * 提供的核心服务：
 * - Reflector: 元数据反射服务
 * - REQUEST: 请求对象提供者
 * - INQUIRER: 请求者实例提供者
 *
 * @example
 * ```typescript
 * // 在服务中使用 Reflector
 * @Injectable()
 * class MyGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     const roles = this.reflector.get<string[]>('roles', context.getHandler());
 *     // ...
 *   }
 * }
 *
 * // 在请求作用域服务中使用 REQUEST
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestScopedService {
 *   constructor(@Inject(REQUEST) private request: Request) {}
 * }
 * ```
 *
 * @module
 */

import { DynamicModule, Global, Module } from '@nestjs/common';
import {
  ExistingProvider,
  FactoryProvider,
  ValueProvider,
} from '@nestjs/common/interfaces';
import { requestProvider } from '../../router/request/request-providers';
import { Reflector } from '../../services';
import { inquirerProvider } from '../inquirer/inquirer-providers';

/**
 * Reflector 别名提供者
 * 允许通过字符串 'Reflector' 或 Reflector 类注入
 */
const ReflectorAliasProvider = {
  provide: Reflector.name,
  useExisting: Reflector,
};

/**
 * 内部核心模块类
 *
 * 提供 NestJS 框架核心功能的全局模块。
 * 在应用启动时自动注册，所有模块都可以访问其导出的服务。
 *
 * 包含的提供者：
 * - Reflector: 用于读取装饰器元数据
 * - ReflectorAliasProvider: Reflector 的字符串别名
 * - requestProvider: 提供 REQUEST 令牌（请求对象）
 * - inquirerProvider: 提供 INQUIRER 令牌（请求者实例）
 *
 * @example
 * ```typescript
 * // 动态注册额外的提供者
 * const dynamicModule = InternalCoreModule.register([
 *   {
 *     provide: 'CUSTOM_SERVICE',
 *     useFactory: () => new CustomService()
 *   }
 * ]);
 *
 * // 使用 Reflector 读取元数据
 * @Injectable()
 * class AuthGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     const isPublic = this.reflector.getAllAndOverride<boolean>(
 *       IS_PUBLIC_KEY,
 *       [context.getHandler(), context.getClass()]
 *     );
 *     if (isPublic) {
 *       return true;
 *     }
 *     // 验证认证...
 *   }
 * }
 * ```
 */
@Global()
@Module({
  providers: [
    Reflector,
    ReflectorAliasProvider,
    requestProvider,
    inquirerProvider,
  ],
  exports: [
    Reflector,
    ReflectorAliasProvider,
    requestProvider,
    inquirerProvider,
  ],
})
export class InternalCoreModule {
  /**
   * 动态注册额外的提供者
   *
   * 在框架初始化时调用，用于注册额外的核心提供者。
   *
   * @param providers - 额外的提供者数组
   * @returns 动态模块配置
   *
   * @example
   * ```typescript
   * // 在框架初始化时
   * const coreModule = InternalCoreModule.register([
   *   {
   *     provide: HttpAdapterHost,
   *     useFactory: () => httpAdapterHost
   *   },
   *   {
   *     provide: LazyModuleLoader,
   *     useFactory: () => lazyModuleLoader
   *   }
   * ]);
   * ```
   */
  static register(
    providers: Array<ValueProvider | FactoryProvider | ExistingProvider>,
  ): DynamicModule {
    return {
      module: InternalCoreModule,
      providers: [...providers],
      exports: [...providers.map(item => item.provide)],
    };
  }
}
