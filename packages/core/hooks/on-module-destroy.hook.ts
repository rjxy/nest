/**
 * @module on-module-destroy.hook
 * @description 模块销毁生命周期钩子的实现
 *
 * 本模块负责在 NestJS 应用关闭过程中调用所有实现了 OnModuleDestroy 接口的
 * 提供者、控制器、可注入项和中间件的 onModuleDestroy 方法。
 *
 * ## 执行时机
 *
 * onModuleDestroy 是应用关闭阶段的第一个生命周期钩子，在以下情况下被调用：
 * - 调用 app.close() 方法时
 * - 收到系统终止信号（如 SIGTERM、SIGINT）且启用了关闭钩子时
 * - 在 beforeApplicationShutdown 之前执行
 *
 * ## 典型使用场景
 *
 * - 释放模块级别的资源
 * - 清理临时文件
 * - 取消订阅或断开消息队列连接
 * - 保存模块状态
 *
 * ## 使用示例
 *
 * ```typescript
 * import { Injectable, OnModuleDestroy } from '@nestjs/common';
 *
 * @Injectable()
 * export class MessageQueueService implements OnModuleDestroy {
 *   private subscriptions: Subscription[] = [];
 *
 *   subscribe(topic: string) {
 *     const subscription = this.client.subscribe(topic);
 *     this.subscriptions.push(subscription);
 *     return subscription;
 *   }
 *
 *   async onModuleDestroy() {
 *     // 模块销毁时取消所有订阅
 *     for (const sub of this.subscriptions) {
 *       await sub.unsubscribe();
 *     }
 *     console.log('所有消息队列订阅已取消');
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
 *   // 启用关闭钩子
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
import { OnModuleDestroy } from '@nestjs/common';
import { isFunction, isNil } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import {
  getNonTransientInstances,
  getTransientInstances,
} from '../injector/helpers/transient-instances';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';

/**
 * 检查给定实例是否实现了 onModuleDestroy 方法
 *
 * 该函数用于类型守卫，判断实例是否具有 onModuleDestroy 生命周期钩子方法。
 * 使用 TypeScript 的类型谓词功能，返回 true 时会将实例类型收窄为 OnModuleDestroy。
 *
 * @param instance - 需要检查的实例对象
 * @returns 如果实例实现了 onModuleDestroy 方法则返回 true，否则返回 false
 *
 * @example
 * ```typescript
 * const service = new DatabaseService();
 * if (hasOnModuleDestroyHook(service)) {
 *   // TypeScript 知道 service 具有 onModuleDestroy 方法
 *   await service.onModuleDestroy();
 * }
 * ```
 */
function hasOnModuleDestroyHook(
  instance: unknown,
): instance is OnModuleDestroy {
  return isFunction((instance as OnModuleDestroy).onModuleDestroy);
}

/**
 * 批量调用实例数组中所有实现了 onModuleDestroy 的实例
 *
 * 该函数遍历给定的实例包装器数组，过滤出非空且实现了 OnModuleDestroy 接口的实例，
 * 并异步调用它们的 onModuleDestroy 方法。
 *
 * @param instances - 实例包装器数组，包含需要检查和调用的实例
 * @returns Promise 数组，每个 Promise 对应一个 onModuleDestroy 调用
 *
 * @internal 此函数为内部实现，不对外导出
 */
function callOperator(instances: InstanceWrapper[]): Promise<any>[] {
  return iterate(instances)
    .filter(instance => !isNil(instance))
    .filter(hasOnModuleDestroyHook)
    .map(async instance =>
      (instance as any as OnModuleDestroy).onModuleDestroy(),
    )
    .toArray();
}

/**
 * 调用模块及其所有子组件的 onModuleDestroy 生命周期钩子
 *
 * 该函数是 NestJS 框架内部使用的核心函数，负责在模块销毁阶段
 * 按正确顺序调用所有组件的 onModuleDestroy 方法。
 *
 * ## 执行流程
 *
 * 1. 获取模块的所有非别名提供者
 * 2. 提取模块类实例（位于提供者数组的第一个位置）
 * 3. 收集所有需要调用钩子的实例（控制器、提供者、可注入项、中间件）
 * 4. 先调用非瞬态实例的钩子（确保单例优先销毁）
 * 5. 再调用瞬态实例的钩子
 * 6. 最后调用模块类本身的钩子（如果实现了且依赖树是静态的）
 *
 * @param module - 需要销毁的模块实例
 * @returns Promise<any> - 当所有 onModuleDestroy 钩子执行完成后解析
 *
 * @example
 * ```typescript
 * // 框架内部调用示例
 * for (const module of reversedModules) {
 *   await callModuleDestroyHook(module);
 * }
 * ```
 *
 * @remarks
 * - 此函数由 NestJS 框架自动调用，开发者无需手动调用
 * - 模块类的钩子只有在依赖树为静态时才会被调用
 * - 销毁顺序通常与初始化顺序相反（后进先出）
 */
export async function callModuleDestroyHook(module: Module): Promise<any> {
  const providers = module.getNonAliasProviders();
  // 模块类实例位于提供者数组的第一个位置
  // 生命周期钩子必须在所有类都正确销毁后才能调用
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
    hasOnModuleDestroyHook(moduleClassInstance) &&
    moduleClassHost.isDependencyTreeStatic()
  ) {
    await moduleClassInstance.onModuleDestroy();
  }
}
