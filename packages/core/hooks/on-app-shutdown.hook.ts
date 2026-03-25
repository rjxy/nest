/**
 * @module on-app-shutdown.hook
 * @description 应用程序关闭生命周期钩子的实现
 *
 * 本模块负责在 NestJS 应用关闭时调用所有实现了 OnApplicationShutdown 接口的
 * 提供者、控制器、可注入项和中间件的 onApplicationShutdown 方法。
 *
 * ## 执行时机
 *
 * onApplicationShutdown 是应用关闭阶段的最后一个生命周期钩子，
 * 在以下情况下被调用：
 * - 调用 app.close() 方法后
 * - 收到系统终止信号（如 SIGTERM、SIGINT）且启用了关闭钩子时
 * - 在 onModuleDestroy 和 beforeApplicationShutdown 之后执行
 *
 * ## 典型使用场景
 *
 * - 关闭数据库连接
 * - 断开与外部服务的连接
 * - 清理全局资源
 * - 从服务发现中心注销
 * - 发送关闭通知
 *
 * ## 使用示例
 *
 * ```typescript
 * import { Injectable, OnApplicationShutdown } from '@nestjs/common';
 *
 * @Injectable()
 * export class DatabaseService implements OnApplicationShutdown {
 *   private connection: DatabaseConnection;
 *
 *   async onApplicationShutdown(signal?: string) {
 *     // 接收到的系统信号（如 'SIGTERM'、'SIGINT'）
 *     console.log(`收到关闭信号: ${signal}`);
 *
 *     // 关闭数据库连接
 *     await this.connection.close();
 *     console.log('数据库连接已关闭');
 *   }
 * }
 * ```
 *
 * ## 系统信号说明
 *
 * 常见的系统信号包括：
 * - SIGTERM: 优雅终止信号，通常由进程管理器发送
 * - SIGINT: 中断信号，通常由 Ctrl+C 触发
 * - SIGHUP: 挂起信号，通常在终端关闭时发送
 *
 * ```typescript
 * @Injectable()
 * export class GracefulShutdownService implements OnApplicationShutdown {
 *   async onApplicationShutdown(signal?: string) {
 *     switch (signal) {
 *       case 'SIGTERM':
 *         console.log('收到 SIGTERM，执行优雅关闭...');
 *         break;
 *       case 'SIGINT':
 *         console.log('收到 SIGINT (Ctrl+C)，执行快速关闭...');
 *         break;
 *       default:
 *         console.log('应用正在关闭...');
 *     }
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
import { OnApplicationShutdown } from '@nestjs/common';
import { isFunction, isNil } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import {
  getNonTransientInstances,
  getTransientInstances,
} from '../injector/helpers/transient-instances';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';

/**
 * 检查给定实例是否实现了 onApplicationShutdown 方法
 *
 * 该函数用于类型守卫，判断实例是否具有 onApplicationShutdown 生命周期钩子方法。
 * 使用 TypeScript 的类型谓词功能，返回 true 时会将实例类型收窄为 OnApplicationShutdown。
 *
 * @param instance - 需要检查的实例对象
 * @returns 如果实例实现了 onApplicationShutdown 方法则返回 true，否则返回 false
 *
 * @example
 * ```typescript
 * const service = new DatabaseService();
 * if (hasOnAppShutdownHook(service)) {
 *   // TypeScript 知道 service 具有 onApplicationShutdown 方法
 *   await service.onApplicationShutdown('SIGTERM');
 * }
 * ```
 */
function hasOnAppShutdownHook(
  instance: unknown,
): instance is OnApplicationShutdown {
  return isFunction((instance as OnApplicationShutdown).onApplicationShutdown);
}

/**
 * 批量调用实例数组中所有实现了 onApplicationShutdown 的实例
 *
 * 该函数遍历给定的实例包装器数组，过滤出非空且实现了 OnApplicationShutdown 接口的实例，
 * 并异步调用它们的 onApplicationShutdown 方法，传递系统信号参数。
 *
 * @param instances - 实例包装器数组，包含需要检查和调用的实例
 * @param signal - 可选的系统信号字符串，如 'SIGTERM'、'SIGINT' 等
 * @returns Promise 数组，每个 Promise 对应一个 onApplicationShutdown 调用
 *
 * @internal 此函数为内部实现，不对外导出
 */
function callOperator(
  instances: InstanceWrapper[],
  signal?: string,
): Promise<any>[] {
  return iterate(instances)
    .filter(instance => !isNil(instance))
    .filter(hasOnAppShutdownHook)
    .map(async instance =>
      (instance as any as OnApplicationShutdown).onApplicationShutdown(signal),
    )
    .toArray();
}

/**
 * 调用模块及其所有子组件的 onApplicationShutdown 生命周期钩子
 *
 * 该函数是 NestJS 框架内部使用的核心函数，负责在应用关闭阶段
 * 按正确顺序调用所有组件的 onApplicationShutdown 方法。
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
 * @param module - 需要执行关闭钩子的模块实例
 * @param signal - 可选的系统信号，表示触发关闭的原因（如 'SIGTERM'、'SIGINT'）
 * @returns Promise<any> - 当所有 onApplicationShutdown 钩子执行完成后解析
 *
 * @example
 * ```typescript
 * // 框架内部调用示例（收到系统信号时）
 * process.on('SIGTERM', async () => {
 *   for (const module of reversedModules) {
 *     await callAppShutdownHook(module, 'SIGTERM');
 *   }
 * });
 * ```
 *
 * @remarks
 * - 此函数由 NestJS 框架自动调用，开发者无需手动调用
 * - 此钩子是关闭阶段的最后一个钩子，执行完成后应用将完全关闭
 * - signal 参数允许服务根据不同的终止原因执行不同的清理逻辑
 */
export async function callAppShutdownHook(
  module: Module,
  signal?: string,
): Promise<any> {
  const providers = module.getNonAliasProviders();
  // 模块类实例位于提供者数组的第一个位置
  // 生命周期钩子必须在所有类都正确初始化后才能调用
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
    hasOnAppShutdownHook(moduleClassInstance) &&
    moduleClassHost.isDependencyTreeStatic()
  ) {
    await moduleClassInstance.onApplicationShutdown(signal);
  }
}
