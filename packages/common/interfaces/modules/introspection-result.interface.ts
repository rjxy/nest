import { Scope } from '../scope-options.interface';

/**
 * 内省结果接口定义
 *
 * @description
 * 内省结果（Introspection Result）用于表示对提供者或模块进行内省分析后的结果。
 * 内省是一种运行时检查机制，允许程序在运行时获取对象的元信息。
 *
 * 在 NestJS 中，内省主要用于：
 * - 分析提供者的作用域（Scope）
 * - 调试依赖注入相关问题
 * - 在运行时动态检查模块和提供者的配置
 *
 * @usageNotes
 *
 * ### 使用 ModuleRef 进行内省
 *
 * ```typescript
 * import { Injectable, OnModuleInit } from '@nestjs/common';
 * import { ModuleRef } from '@nestjs/core';
 * import { UserService } from './user.service';
 *
 * @Injectable()
 * export class AppService implements OnModuleInit {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async onModuleInit() {
 *     // 内省 UserService 的作用域信息
 *     const introspectionResult = await this.moduleRef.introspect(UserService);
 *
 *     console.log('UserService 作用域:', introspectionResult.scope);
 *     // 输出: 0 (Scope.DEFAULT)、1 (Scope.TRANSIENT) 或 2 (Scope.REQUEST)
 *   }
 * }
 * ```
 *
 * ### 理解不同的 Scope 值
 *
 * ```typescript
 * import { Injectable, Scope } from '@nestjs/common';
 *
 * // Scope.DEFAULT (0) - 单例模式，整个应用共享一个实例
 * @Injectable({ scope: Scope.DEFAULT })
 * export class SingletonService {}
 *
 * // Scope.TRANSIENT (1) - 每次注入时创建新实例
 * @Injectable({ scope: Scope.TRANSIENT })
 * export class TransientService {}
 *
 * // Scope.REQUEST (2) - 每个请求创建新实例
 * @Injectable({ scope: Scope.REQUEST })
 * export class RequestScopedService {}
 *
 * // 内省结果示例
 * @Injectable()
 * export class DebugService implements OnModuleInit {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async onModuleInit() {
 *     const singletonResult = await this.moduleRef.introspect(SingletonService);
 *     const transientResult = await this.moduleRef.introspect(TransientService);
 *     const requestResult = await this.moduleRef.introspect(RequestScopedService);
 *
 *     console.log('Singleton scope:', singletonResult.scope); // 0
 *     console.log('Transient scope:', transientResult.scope); // 1
 *     console.log('Request scope:', requestResult.scope);     // 2
 *   }
 * }
 * ```
 *
 * ### 在工厂提供者中使用内省
 *
 * ```typescript
 * import { Module, Scope } from '@nestjs/common';
 * import { ModuleRef } from '@nestjs/core';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'DYNAMIC_SERVICE',
 *       scope: Scope.TRANSIENT,
 *       useFactory: async (moduleRef: ModuleRef) => {
 *         // 可以内省其他服务来做决策
 *         const result = await moduleRef.introspect(SomeService);
 *
 *         if (result.scope === Scope.REQUEST) {
 *           return new RequestAwareService();
 *         }
 *         return new DefaultService();
 *       },
 *       inject: [ModuleRef],
 *     },
 *   ],
 * })
 * export class DynamicModule {}
 * ```
 *
 * ### 实际应用场景
 *
 * ```typescript
 * // 日志服务根据被注入服务的作用域调整行为
 * @Injectable()
 * export class SmartLogger implements OnModuleInit {
 *   private serviceScopes = new Map<string, Scope>();
 *
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async analyzeService(token: any): Promise<IntrospectionResult> {
 *     const result = await this.moduleRef.introspect(token);
 *     this.serviceScopes.set(token.name, result.scope);
 *     return result;
 *   }
 *
 *   log(serviceName: string, message: string) {
 *     const scope = this.serviceScopes.get(serviceName);
 *     const scopeLabel = this.getScopeLabel(scope);
 *     console.log(`[${scopeLabel}] ${serviceName}: ${message}`);
 *   }
 *
 *   private getScopeLabel(scope: Scope): string {
 *     switch (scope) {
 *       case Scope.DEFAULT: return 'SINGLETON';
 *       case Scope.TRANSIENT: return 'TRANSIENT';
 *       case Scope.REQUEST: return 'REQUEST';
 *       default: return 'UNKNOWN';
 *     }
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/injection-scopes
 * @see Scope
 *
 * @publicApi
 */
export interface IntrospectionResult {
  /**
   * 提供者或工厂的生命周期作用域
   *
   * @description
   * 表示宿主类或工厂函数的生命周期作用域枚举值。
   *
   * 可能的值：
   * - `Scope.DEFAULT` (0): 单例作用域，整个应用生命周期内只创建一个实例
   * - `Scope.TRANSIENT` (1): 瞬态作用域，每次注入时都创建新实例
   * - `Scope.REQUEST` (2): 请求作用域，每个请求创建一个实例
   *
   * @example
   * ```typescript
   * const result = await moduleRef.introspect(MyService);
   *
   * switch (result.scope) {
   *   case Scope.DEFAULT:
   *     console.log('这是一个单例服务');
   *     break;
   *   case Scope.TRANSIENT:
   *     console.log('这是一个瞬态服务');
   *     break;
   *   case Scope.REQUEST:
   *     console.log('这是一个请求作用域服务');
   *     break;
   * }
   * ```
   */
  scope: Scope;
}
