/**
 * @module on-module-init.hook
 * @description 模块初始化生命周期钩子的实现
 *
 * 本模块负责在 NestJS 应用启动过程中调用所有实现了 OnModuleInit 接口的
 * 提供者、控制器、可注入项和中间件的 onModuleInit 方法。
 *
 * ## 执行时机
 *
 * onModuleInit 是应用启动阶段的第一个生命周期钩子，在以下情况下被调用：
 * - 模块的依赖注入完成后
 * - 所有依赖都已解析并实例化后
 * - 在 onApplicationBootstrap 之前
 *
 * ## 典型使用场景
 *
 * - 初始化数据库连接
 * - 加载配置文件
 * - 预热缓存
 * - 初始化外部服务客户端
 *
 * ## 使用示例
 *
 * ```typescript
 * import { Injectable, OnModuleInit } from '@nestjs/common';
 * import { ConfigService } from '@nestjs/config';
 *
 * @Injectable()
 * export class CacheService implements OnModuleInit {
 *   constructor(private configService: ConfigService) {}
 *
 *   async onModuleInit() {
 *     // 模块初始化时预热缓存
 *     const cacheConfig = this.configService.get('cache');
 *     await this.warmupCache(cacheConfig);
 *     console.log('缓存预热完成');
 *   }
 *
 *   private async warmupCache(config: any) {
 *     // 缓存预热逻辑
 *   }
 * }
 * ```
 *
 * ## 执行顺序说明
 *
 * 1. 首先处理非瞬态（singleton）实例
 * 2. 然后处理瞬态（transient）实例
 * 3. 最后处理模块类本身
 *
 * 这种顺序确保了依赖项在依赖它们的组件之前完成初始化。
 */
import { OnModuleInit } from '@nestjs/common';
import { isFunction, isNil } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import {
  getNonTransientInstances,
  getTransientInstances,
} from '../injector/helpers/transient-instances';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';

/**
 * 检查给定实例是否实现了 onModuleInit 方法
 *
 * 该函数用于类型守卫，判断实例是否具有 onModuleInit 生命周期钩子方法。
 * 这是 TypeScript 的类型谓词函数，返回 true 时会将实例类型收窄为 OnModuleInit。
 *
 * @param instance - 需要检查的实例对象
 * @returns 如果实例实现了 onModuleInit 方法则返回 true，否则返回 false
 *
 * @example
 * ```typescript
 * const service = new MyService();
 * if (hasOnModuleInitHook(service)) {
 *   // TypeScript 现在知道 service 具有 onModuleInit 方法
 *   await service.onModuleInit();
 * }
 * ```
 */
function hasOnModuleInitHook(instance: unknown): instance is OnModuleInit {
  return isFunction((instance as OnModuleInit).onModuleInit);
}

/**
 * 批量调用实例数组中所有实现了 onModuleInit 的实例
 *
 * 该函数遍历给定的实例包装器数组，过滤出非空且实现了 onModuleInit 接口的实例，
 * 并异步调用它们的 onModuleInit 方法。
 *
 * @param instances - 实例包装器数组，包含需要检查和调用的实例
 * @returns Promise 数组，每个 Promise 对应一个 onModuleInit 调用
 *
 * @internal 此函数为内部实现，不对外导出
 */
function callOperator(instances: InstanceWrapper[]): Promise<any>[] {
  return iterate(instances)
    .filter(instance => !isNil(instance))
    .filter(hasOnModuleInitHook)
    .map(async instance => (instance as any as OnModuleInit).onModuleInit())
    .toArray();
}

/**
 * 调用模块及其所有子组件的 onModuleInit 生命周期钩子
 *
 * 该函数是 NestJS 框架内部使用的核心函数，负责在模块初始化阶段
 * 按正确顺序调用所有组件的 onModuleInit 方法。
 *
 * ## 执行流程
 *
 * 1. 获取模块的所有非别名提供者
 * 2. 提取模块类实例（位于提供者数组的第一个位置）
 * 3. 收集所有需要调用钩子的实例（控制器、提供者、可注入项、中间件）
 * 4. 先调用非瞬态实例的钩子（确保单例优先初始化）
 * 5. 再调用瞬态实例的钩子
 * 6. 最后调用模块类本身的钩子（如果实现了且依赖树是静态的）
 *
 * @param module - 需要初始化的模块实例
 * @returns Promise<void> - 当所有 onModuleInit 钩子执行完成后解析
 *
 * @example
 * ```typescript
 * // 框架内部调用示例
 * for (const module of modules) {
 *   await callModuleInitHook(module);
 * }
 * ```
 *
 * @remarks
 * - 此函数由 NestJS 框架自动调用，开发者无需手动调用
 * - 模块类的钩子只有在依赖树为静态时才会被调用
 * - 所有钩子调用都是异步的，使用 Promise.all 并行执行同类型实例的钩子
 */
export async function callModuleInitHook(module: Module): Promise<void> {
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
    hasOnModuleInitHook(moduleClassInstance) &&
    moduleClassHost.isDependencyTreeStatic()
  ) {
    await moduleClassInstance.onModuleInit();
  }
}
