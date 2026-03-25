/**
 * NestJS 生命周期钩子接口导出模块
 *
 * @description
 * 本模块导出所有 NestJS 生命周期钩子相关的接口。
 * 生命周期钩子允许开发者在应用程序或模块的不同阶段执行特定逻辑。
 *
 * ## 生命周期钩子执行顺序
 *
 * ### 启动阶段（按顺序执行）
 * 1. `OnModuleInit` - 模块初始化完成后
 * 2. `OnApplicationBootstrap` - 应用启动完成后
 *
 * ### 关闭阶段（按顺序执行）
 * 1. `OnModuleDestroy` - 模块销毁前
 * 2. `BeforeApplicationShutdown` - 应用关闭前
 * 3. `OnApplicationShutdown` - 应用关闭时
 *
 * ## 使用示例
 *
 * ```typescript
 * import {
 *   Injectable,
 *   OnModuleInit,
 *   OnModuleDestroy,
 *   OnApplicationBootstrap,
 *   OnApplicationShutdown,
 *   BeforeApplicationShutdown,
 * } from '@nestjs/common';
 *
 * @Injectable()
 * export class LifecycleService
 *   implements
 *     OnModuleInit,
 *     OnApplicationBootstrap,
 *     OnModuleDestroy,
 *     BeforeApplicationShutdown,
 *     OnApplicationShutdown
 * {
 *   // 1. 模块初始化完成后调用
 *   onModuleInit() {
 *     console.log('1. 模块初始化完成');
 *   }
 *
 *   // 2. 应用启动完成后调用
 *   onApplicationBootstrap() {
 *     console.log('2. 应用启动完成');
 *   }
 *
 *   // 3. 模块销毁前调用
 *   onModuleDestroy() {
 *     console.log('3. 模块即将销毁');
 *   }
 *
 *   // 4. 应用关闭前调用
 *   beforeApplicationShutdown(signal?: string) {
 *     console.log(`4. 应用即将关闭，信号: ${signal}`);
 *   }
 *
 *   // 5. 应用关闭时调用
 *   onApplicationShutdown(signal?: string) {
 *     console.log(`5. 应用正在关闭，信号: ${signal}`);
 *   }
 * }
 * ```
 *
 * ## 启用关闭钩子
 *
 * 要使用关闭阶段的钩子，必须先启用它们：
 *
 * ```typescript
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 启用关闭钩子以监听系统信号
 *   app.enableShutdownHooks();
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/lifecycle-events
 *
 * @module
 */

export * from './before-application-shutdown.interface';
export * from './on-application-bootstrap.interface';
export * from './on-application-shutdown.interface';
export * from './on-destroy.interface';
export * from './on-init.interface';
