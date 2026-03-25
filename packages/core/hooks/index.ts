/**
 * @module hooks
 * @description NestJS 生命周期钩子模块的统一导出入口
 *
 * 本模块导出了 NestJS 框架中所有生命周期钩子的实现函数，这些钩子允许开发者
 * 在应用程序的不同阶段执行自定义逻辑。
 *
 * ## NestJS 生命周期钩子执行顺序
 *
 * 应用启动阶段（按顺序执行）：
 * 1. onModuleInit - 模块初始化时调用
 * 2. onApplicationBootstrap - 应用程序完全启动后调用
 *
 * 应用关闭阶段（按顺序执行）：
 * 1. onModuleDestroy - 模块销毁时调用
 * 2. beforeApplicationShutdown - 应用关闭前调用（可接收系统信号）
 * 3. onApplicationShutdown - 应用关闭时调用（可接收系统信号）
 *
 * ## 使用示例
 *
 * ```typescript
 * import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
 *
 * @Injectable()
 * export class DatabaseService implements OnModuleInit, OnModuleDestroy {
 *   async onModuleInit() {
 *     // 模块初始化时建立数据库连接
 *     await this.connect();
 *     console.log('数据库连接已建立');
 *   }
 *
 *   async onModuleDestroy() {
 *     // 模块销毁时关闭数据库连接
 *     await this.disconnect();
 *     console.log('数据库连接已关闭');
 *   }
 * }
 * ```
 *
 * ## 启用关闭钩子
 *
 * 默认情况下，关闭钩子（onModuleDestroy、beforeApplicationShutdown、onApplicationShutdown）
 * 不会自动触发。需要在 main.ts 中显式启用：
 *
 * ```typescript
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   // 启用关闭钩子监听系统信号
 *   app.enableShutdownHooks();
 *   await app.listen(3000);
 * }
 * ```
 */
export * from './on-app-bootstrap.hook';
export * from './on-app-shutdown.hook';
export * from './on-module-destroy.hook';
export * from './on-module-init.hook';
export * from './before-app-shutdown.hook';
