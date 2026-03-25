/**
 * NestJS 模块系统核心接口导出
 *
 * @description
 * 此文件导出 NestJS 模块系统相关的所有核心接口定义。
 * 这些接口是构建 NestJS 应用的基础，用于定义模块、提供者和依赖注入的行为。
 *
 * 导出的接口包括：
 *
 * - `DynamicModule` - 动态模块接口，用于运行时配置模块
 * - `ForwardReference` - 前向引用接口，用于解决循环依赖
 * - `InjectionToken` - 注入令牌类型，用于标识提供者
 * - `IntrospectionResult` - 内省结果接口，用于运行时检查提供者
 * - `ModuleMetadata` - 模块元数据接口，@Module 装饰器的配置类型
 * - `NestModule` - 模块接口，用于配置中间件
 * - `OptionalFactoryDependency` - 可选工厂依赖类型，用于声明可选的工厂依赖
 * - `Provider` - 提供者类型，包含所有提供者变体
 * - `ClassProvider` - 类提供者接口 (useClass)
 * - `ValueProvider` - 值提供者接口 (useValue)
 * - `FactoryProvider` - 工厂提供者接口 (useFactory)
 * - `ExistingProvider` - 别名提供者接口 (useExisting)
 *
 * @example
 * ```typescript
 * import {
 *   Module,
 *   DynamicModule,
 *   Provider,
 *   ModuleMetadata,
 * } from '@nestjs/common';
 *
 * // 使用这些接口创建自定义动态模块
 * @Module({})
 * export class CustomModule {
 *   static forRoot(options: CustomOptions): DynamicModule {
 *     const providers: Provider[] = [
 *       {
 *         provide: 'OPTIONS',
 *         useValue: options,
 *       },
 *       CustomService,
 *     ];
 *
 *     return {
 *       module: CustomModule,
 *       providers,
 *       exports: providers,
 *     };
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/modules
 * @see https://docs.nestjs.com/fundamentals/custom-providers
 *
 * @publicApi
 */

export * from './dynamic-module.interface';
export * from './forward-reference.interface';
export * from './injection-token.interface';
export * from './introspection-result.interface';
export * from './module-metadata.interface';
export * from './nest-module.interface';
export * from './optional-factory-dependency.interface';
export * from './provider.interface';
