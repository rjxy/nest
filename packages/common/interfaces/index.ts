/**
 * NestJS 公共接口模块
 *
 * 此模块导出 NestJS 框架中所有公共接口定义，是构建 NestJS 应用程序的基础类型系统。
 *
 * @module interfaces
 *
 * @remarks
 * 本模块包含以下类别的接口：
 *
 * **基础类型**
 * - `Abstract`: 抽象类类型接口
 * - `Type`: 可实例化类类型接口
 * - `Injectable`: 可注入类型定义
 *
 * **控制器相关**
 * - `Controller`: 控制器类型
 * - `ControllerMetadata`: 控制器元数据
 *
 * **异常处理**
 * - `ExceptionFilter`: HTTP 异常过滤器
 * - `RpcExceptionFilter`: 微服务异常过滤器
 * - `WsExceptionFilter`: WebSocket 异常过滤器
 *
 * **特性接口**
 * - `ArgumentsHost`: 参数宿主接口
 * - `ExecutionContext`: 执行上下文接口
 * - `CanActivate`: 守卫接口
 * - `NestInterceptor`: 拦截器接口
 * - `PipeTransform`: 管道接口
 *
 * **模块系统**
 * - `ModuleMetadata`: 模块元数据
 * - `DynamicModule`: 动态模块
 * - `Provider`: 提供者接口
 *
 * **应用程序接口**
 * - `INestApplication`: HTTP 应用程序接口
 * - `INestMicroservice`: 微服务接口
 * - `INestApplicationContext`: 应用上下文接口
 *
 * **生命周期钩子**
 * - `OnModuleInit`: 模块初始化钩子
 * - `OnModuleDestroy`: 模块销毁钩子
 * - `OnApplicationBootstrap`: 应用启动钩子
 * - `OnApplicationShutdown`: 应用关闭钩子
 *
 * @example
 * ```typescript
 * import {
 *   Controller,
 *   Injectable,
 *   Module,
 *   CanActivate,
 *   ExecutionContext,
 *   NestInterceptor,
 *   PipeTransform,
 * } from '@nestjs/common';
 *
 * // 使用这些接口来定义类型
 * @Injectable()
 * class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     return true;
 *   }
 * }
 * ```
 */

// 基础类型接口
export * from './abstract.interface';

// 控制器相关接口
export * from './controllers/controller-metadata.interface';
export * from './controllers/controller.interface';

// 异常处理接口
export * from './exceptions/exception-filter.interface';
export * from './exceptions/rpc-exception-filter.interface';
export * from './exceptions/ws-exception-filter.interface';

// 外部库验证接口
export * from './external/validation-error.interface';

// 特性接口（守卫、拦截器、管道等）
export * from './features/arguments-host.interface';
export * from './features/can-activate.interface';
export * from './features/custom-route-param-factory.interface';
export * from './features/execution-context.interface';
export * from './features/nest-interceptor.interface';
export * from './features/paramtype.interface';
export * from './features/pipe-transform.interface';

// 全局配置接口
export * from './global-prefix-options.interface';

// 生命周期钩子接口
export * from './hooks';

// HTTP 相关接口
export * from './http';

// 可注入类型
export * from './injectable.interface';

// 微服务混合应用选项
export * from './microservices/nest-hybrid-application-options.interface';

// 中间件接口
export * from './middleware';

// 模块系统接口
export * from './modules';

// 应用上下文接口
export * from './nest-application-context.interface';

// 应用程序选项接口
export * from './nest-application-options.interface';

// 核心应用程序接口
export * from './nest-application.interface';

// 微服务接口
export * from './nest-microservice.interface';

// 作用域选项接口
export * from './scope-options.interface';

// 关闭钩子选项接口
export * from './shutdown-hooks-options.interface';

// 类型接口
export * from './type.interface';

// 版本控制选项接口
export * from './version-options.interface';

// WebSocket 适配器接口
export * from './websockets/web-socket-adapter.interface';
