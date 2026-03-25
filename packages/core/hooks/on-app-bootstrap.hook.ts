/**
 * @module on-app-bootstrap.hook
 * @description 应用程序启动完成生命周期钩子的实现
 *
 * 本模块负责在 NestJS 应用完全启动后调用所有实现了 OnApplicationBootstrap 接口的
 * 提供者、控制器、可注入项和中间件的 onApplicationBootstrap 方法。
 *
 * ## 执行时机
 *
 * onApplicationBootstrap 是应用启动阶段的第二个（也是最后一个）生命周期钩子，
 * 在以下情况下被调用：
 * - 所有模块的 onModuleInit 执行完成后
 * - 应用程序完全初始化，准备开始接收请求之前
 * - HTTP 服务器开始监听之前
 *
 * ## 典型使用场景
 *
 * - 启动后台任务或定时任务
 * - 注册应用到服务发现中心
 * - 发送应用启动通知
 * - 执行健康检查初始化
 * - 预加载全局数据
 *
 * ## 使用示例
 *
 * ```typescript
 * import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
 *
 * @Injectable()
 * export class TaskSchedulerService implements OnApplicationBootstrap {
 *   private tasks: ScheduledTask[] = [];
 *
 *   async onApplicationBootstrap() {
 *     // 应用启动完成后开始执行定时任务
 *     console.log('应用启动完成，开始执行定时任务...');
 *     await this.startScheduledTasks();
 *   }
 *
 *   private async startScheduledTasks() {
 *     // 启动所有注册的定时任务
 *     for (const task of this.tasks) {
 *       task.start();
 *     }
 *   }
 * }
 * ```
 *
 * ## 与 onModuleInit 的区别
 *
 * | 特性 | onModuleInit | onApplicationBootstrap |
 * |------|-------------|----------------------|
 * | 执行顺序 | 先执行 | 后执行 |
 * | 适用场景 | 模块级初始化 | 应用级初始化 |
 * | 依赖保证 | 当前模块依赖已就绪 | 所有模块都已初始化 |
 *
 * ## 执行顺序说明
 *
 * 1. 首先处理非瞬态（singleton）实例
 * 2. 然后处理瞬态（transient）实例
 * 3. 最后处理模块类本身
 */
import { OnApplicationBootstrap } from '@nestjs/common';
import { isFunction, isNil } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import {
  getNonTransientInstances,
  getTransientInstances,
} from '../injector/helpers/transient-instances';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';

/**
 * 检查给定实例是否实现了 onApplicationBootstrap 方法
 *
 * 该函数用于类型守卫，判断实例是否具有 onApplicationBootstrap 生命周期钩子方法。
 * 使用 TypeScript 的类型谓词功能，返回 true 时会将实例类型收窄为 OnApplicationBootstrap。
 *
 * @param instance - 需要检查的实例对象
 * @returns 如果实例实现了 onApplicationBootstrap 方法则返回 true，否则返回 false
 *
 * @example
 * ```typescript
 * const service = new TaskSchedulerService();
 * if (hasOnAppBootstrapHook(service)) {
 *   // TypeScript 知道 service 具有 onApplicationBootstrap 方法
 *   await service.onApplicationBootstrap();
 * }
 * ```
 */
function hasOnAppBootstrapHook(
  instance: unknown,
): instance is OnApplicationBootstrap {
  return isFunction(
    (instance as OnApplicationBootstrap).onApplicationBootstrap,
  );
}

/**
 * 批量调用实例数组中所有实现了 onApplicationBootstrap 的实例
 *
 * 该函数遍历给定的实例包装器数组，过滤出非空且实现了 OnApplicationBootstrap 接口的实例，
 * 并异步调用它们的 onApplicationBootstrap 方法。
 *
 * @param instances - 实例包装器数组，包含需要检查和调用的实例
 * @returns Promise 数组，每个 Promise 对应一个 onApplicationBootstrap 调用
 *
 * @internal 此函数为内部实现，不对外导出
 */
function callOperator(instances: InstanceWrapper[]): Promise<any>[] {
  return iterate(instances)
    .filter(instance => !isNil(instance))
    .filter(hasOnAppBootstrapHook)
    .map(async instance =>
      (instance as any as OnApplicationBootstrap).onApplicationBootstrap(),
    )
    .toArray();
}

/**
 * 调用模块及其所有子组件的 onApplicationBootstrap 生命周期钩子
 *
 * 该函数是 NestJS 框架内部使用的核心函数，负责在应用启动完成阶段
 * 按正确顺序调用所有组件的 onApplicationBootstrap 方法。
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
 * @param module - 需要执行启动钩子的模块实例
 * @returns Promise<any> - 当所有 onApplicationBootstrap 钩子执行完成后解析
 *
 * @example
 * ```typescript
 * // 框架内部调用示例（在所有模块的 onModuleInit 完成后）
 * for (const module of modules) {
 *   await callModuleBootstrapHook(module);
 * }
 * // 此时应用已完全启动，可以开始监听请求
 * ```
 *
 * @remarks
 * - 此函数由 NestJS 框架自动调用，开发者无需手动调用
 * - 在所有模块的 onModuleInit 执行完成后才会调用此钩子
 * - 此钩子执行完成后，应用才会开始监听 HTTP 请求
 */
export async function callModuleBootstrapHook(module: Module): Promise<any> {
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
  await Promise.all(callOperator(nonTransientInstances));

  // 然后处理瞬态（transient）实例
  const transientInstances = getTransientInstances(instances);
  await Promise.all(callOperator(transientInstances));

  // 最后调用模块类实例本身的钩子
  const moduleClassInstance = moduleClassHost.instance;
  if (
    moduleClassInstance &&
    hasOnAppBootstrapHook(moduleClassInstance) &&
    moduleClassHost.isDependencyTreeStatic()
  ) {
    await moduleClassInstance.onApplicationBootstrap();
  }
}
