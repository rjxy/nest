/**
 * @module before-app-shutdown.hook
 * @description 应用程序关闭前生命周期钩子的实现
 *
 * 本模块负责在 NestJS 应用关闭之前调用所有实现了 BeforeApplicationShutdown 接口的
 * 提供者、控制器、可注入项和中间件的 beforeApplicationShutdown 方法。
 *
 * ## 执行时机
 *
 * beforeApplicationShutdown 是应用关闭阶段的第二个生命周期钩子，
 * 在以下情况下被调用：
 * - 调用 app.close() 方法后
 * - 收到系统终止信号（如 SIGTERM、SIGINT）且启用了关闭钩子时
 * - 在 onModuleDestroy 之后，onApplicationShutdown 之前执行
 *
 * ## 与 onApplicationShutdown 的区别
 *
 * | 特性 | beforeApplicationShutdown | onApplicationShutdown |
 * |------|--------------------------|----------------------|
 * | 执行顺序 | 先执行 | 后执行 |
 * | 适用场景 | 关闭前准备工作 | 最终资源清理 |
 * | 典型用途 | 停止接收新请求、完成进行中的请求 | 关闭连接、释放资源 |
 *
 * ## 典型使用场景
 *
 * - 停止接收新的请求
 * - 等待当前正在处理的请求完成
 * - 发送即将关闭的通知
 * - 将服务标记为不健康（健康检查）
 * - 执行优雅关闭的准备工作
 *
 * ## 使用示例
 *
 * ```typescript
 * import { Injectable, BeforeApplicationShutdown } from '@nestjs/common';
 *
 * @Injectable()
 * export class GracefulShutdownService implements BeforeApplicationShutdown {
 *   private isShuttingDown = false;
 *   private activeRequests = 0;
 *
 *   async beforeApplicationShutdown(signal?: string) {
 *     console.log(`收到关闭信号: ${signal}，开始优雅关闭...`);
 *
 *     // 标记为关闭中，停止接收新请求
 *     this.isShuttingDown = true;
 *
 *     // 等待所有进行中的请求完成
 *     while (this.activeRequests > 0) {
 *       console.log(`等待 ${this.activeRequests} 个请求完成...`);
 *       await new Promise(resolve => setTimeout(resolve, 1000));
 *     }
 *
 *     console.log('所有请求已完成，可以安全关闭');
 *   }
 * }
 * ```
 *
 * ## 健康检查集成示例
 *
 * ```typescript
 * import { Injectable, BeforeApplicationShutdown } from '@nestjs/common';
 * import { HealthIndicatorResult } from '@nestjs/terminus';
 *
 * @Injectable()
 * export class AppHealthService implements BeforeApplicationShutdown {
 *   private isHealthy = true;
 *
 *   async beforeApplicationShutdown(signal?: string) {
 *     // 将应用标记为不健康，让负载均衡器停止发送流量
 *     this.isHealthy = false;
 *     console.log('应用已标记为不健康，等待流量排空...');
 *
 *     // 等待负载均衡器健康检查生效
 *     await new Promise(resolve => setTimeout(resolve, 5000));
 *   }
 *
 *   checkHealth(): HealthIndicatorResult {
 *     return {
 *       app: { status: this.isHealthy ? 'up' : 'down' }
 *     };
 *   }
 * }
 * ```
 *
 * ## 启用关闭钩子
 *
 * 默认情况下，关闭钩子不会自动触发。需要在 main.ts 中启用：
 *
 * ```typescript
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   // 启用关闭钩子，监听系统信号
 *   app.enableShutdownHooks();
 *   await app.listen(3000);
 * }
 * ```
 *
 * ## 执行顺序说明
 *
 * 1. 首先处理非瞬态（singleton）实例
 * 2. 然后处理瞬态（transient）实例
 * 3. 最后处理模块类本身
 */
import { BeforeApplicationShutdown } from '@nestjs/common';
import { isFunction, isNil } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import {
  getNonTransientInstances,
  getTransientInstances,
} from '../injector/helpers/transient-instances';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';

/**
 * 检查给定实例是否实现了 beforeApplicationShutdown 方法
 *
 * 该函数用于类型守卫，判断实例是否具有 beforeApplicationShutdown 生命周期钩子方法。
 * 使用 TypeScript 的类型谓词功能，返回 true 时会将实例类型收窄为 BeforeApplicationShutdown。
 *
 * @param instance - 需要检查的实例对象
 * @returns 如果实例实现了 beforeApplicationShutdown 方法则返回 true，否则返回 false
 *
 * @example
 * ```typescript
 * const service = new GracefulShutdownService();
 * if (hasBeforeApplicationShutdownHook(service)) {
 *   // TypeScript 知道 service 具有 beforeApplicationShutdown 方法
 *   await service.beforeApplicationShutdown('SIGTERM');
 * }
 * ```
 */
function hasBeforeApplicationShutdownHook(
  instance: unknown,
): instance is BeforeApplicationShutdown {
  return isFunction(
    (instance as BeforeApplicationShutdown).beforeApplicationShutdown,
  );
}

/**
 * 批量调用实例数组中所有实现了 beforeApplicationShutdown 的实例
 *
 * 该函数遍历给定的实例包装器数组，过滤出非空且实现了 BeforeApplicationShutdown 接口的实例，
 * 并异步调用它们的 beforeApplicationShutdown 方法，传递系统信号参数。
 *
 * @param instances - 实例包装器数组，包含需要检查和调用的实例
 * @param signal - 可选的系统信号字符串，如 'SIGTERM'、'SIGINT' 等
 * @returns Promise 数组，每个 Promise 对应一个 beforeApplicationShutdown 调用
 *
 * @internal 此函数为内部实现，不对外导出
 */
function callOperator(
  instances: InstanceWrapper[],
  signal?: string,
): Promise<any>[] {
  return iterate(instances)
    .filter(instance => !isNil(instance))
    .filter(hasBeforeApplicationShutdownHook)
    .map(async instance =>
      (instance as any as BeforeApplicationShutdown).beforeApplicationShutdown(
        signal,
      ),
    )
    .toArray();
}

/**
 * 调用模块及其所有子组件的 beforeApplicationShutdown 生命周期钩子
 *
 * 该函数是 NestJS 框架内部使用的核心函数，负责在应用关闭前阶段
 * 按正确顺序调用所有组件的 beforeApplicationShutdown 方法。
 *
 * ## 执行流程
 *
 * 1. 获取模块的所有非别名提供者
 * 2. 提取模块类实例（位于提供者数组的第一个位置）
 * 3. 收集所有需要调用钩子的实例（控制器、提供者、可注入项、中间件）
 * 4. 先调用非瞬态实例的钩子
 * 5. 再调用瞬态实例的钩子
 * 6. 最后调用模块类本身的钩子（如果实现了且依赖树是静态的）
 *
 * @param module - 需要执行关闭前钩子的模块实例
 * @param signal - 可选的系统信号，表示触发关闭的原因（如 'SIGTERM'、'SIGINT'）
 * @returns Promise<void> - 当所有 beforeApplicationShutdown 钩子执行完成后解析
 *
 * @example
 * ```typescript
 * // 框架内部调用示例（在 onModuleDestroy 之后，onApplicationShutdown 之前）
 * for (const module of reversedModules) {
 *   await callBeforeAppShutdownHook(module, 'SIGTERM');
 * }
 * ```
 *
 * @remarks
 * - 此函数由 NestJS 框架自动调用，开发者无需手动调用
 * - 此钩子适合执行优雅关闭的准备工作，如等待进行中的请求完成
 * - signal 参数允许服务根据不同的终止原因执行不同的准备逻辑
 */
export async function callBeforeAppShutdownHook(
  module: Module,
  signal?: string,
): Promise<void> {
  const providers = module.getNonAliasProviders();
  const [_, moduleClassHost] = providers.shift()!;
  const instances = [
    ...module.controllers,
    ...providers,
    ...module.injectables,
    ...module.middlewares,
  ];

  // 首先处理非瞬态（singleton）实例
  const nonTransientInstances = getNonTransientInstances(instances);
  await Promise.all(callOperator(nonTransientInstances, signal));

  // 然后处理瞬态（transient）实例
  const transientInstances = getTransientInstances(instances);
  await Promise.all(callOperator(transientInstances, signal));

  // 最后调用模块类实例本身的钩子
  const moduleClassInstance = moduleClassHost.instance;
  if (
    moduleClassInstance &&
    hasBeforeApplicationShutdownHook(moduleClassInstance) &&
    moduleClassHost.isDependencyTreeStatic()
  ) {
    await moduleClassInstance.beforeApplicationShutdown(signal);
  }
}
