/**
 * 模块容器模块
 *
 * ModulesContainer 是存储所有模块的中央容器。
 * 继承自 Map，提供了按模块令牌访问模块的能力，同时添加了额外的实用方法。
 *
 * 核心功能：
 * - 存储所有注册的模块
 * - 提供应用唯一标识符
 * - 管理 RPC 目标注册表
 *
 * @example
 * ```typescript
 * // 获取所有模块
 * const modules = container.getModules();
 *
 * // 遍历模块
 * modules.forEach((module, token) => {
 *   console.log(`Module: ${module.name}, Token: ${token}`);
 * });
 *
 * // 根据 ID 获取模块
 * const module = modules.getById('module-uuid');
 *
 * // 获取应用 ID
 * const appId = modules.applicationId;
 * ```
 *
 * @module
 */

import { Observable, ReplaySubject } from 'rxjs';
import { uid } from 'uid';
import { Module } from './module';

/**
 * 模块容器类
 *
 * 继承自 Map，存储所有注册的模块。
 * 键为模块令牌（字符串），值为 Module 实例。
 *
 * @example
 * ```typescript
 * const container = new ModulesContainer();
 *
 * // 添加模块
 * container.set('AppModule_token', appModule);
 *
 * // 获取模块
 * const module = container.get('AppModule_token');
 *
 * // 检查模块是否存在
 * if (container.has('AppModule_token')) {
 *   // ...
 * }
 *
 * // 遍历所有模块
 * container.forEach(module => {
 *   console.log(module.name);
 * });
 *
 * // 获取模块数量
 * console.log(container.size);
 * ```
 */
export class ModulesContainer extends Map<string, Module> {
  /** 应用唯一标识符 */
  private readonly _applicationId = uid(21);
  /** RPC 目标注册表（使用 ReplaySubject 以便新订阅者可以接收历史数据） */
  private readonly _rpcTargetRegistry$ = new ReplaySubject<any>();

  /**
   * 获取应用实例的唯一标识符
   *
   * 每个 NestJS 应用实例都有一个唯一的 ID。
   * 这在微服务或分布式系统中用于区分不同的应用实例。
   *
   * @returns 应用 ID
   *
   * @example
   * ```typescript
   * const appId = modulesContainer.applicationId;
   * console.log(`Application ID: ${appId}`);
   * // 输出: Application ID: x1y2z3a4b5c6d7e8f9g10
   * ```
   */
  get applicationId(): string {
    return this._applicationId;
  }

  /**
   * 根据 ID 获取模块
   *
   * 遍历所有模块，找到 ID 匹配的模块。
   *
   * @param id - 模块的唯一标识符
   * @returns 找到的模块或 undefined
   *
   * @example
   * ```typescript
   * const module = modulesContainer.getById('M_UserModule_abc123');
   * if (module) {
   *   console.log(`Found module: ${module.name}`);
   * }
   * ```
   */
  public getById(id: string): Module | undefined {
    return Array.from(this.values()).find(moduleRef => moduleRef.id === id);
  }

  /**
   * 获取 RPC 目标注册表
   *
   * 返回一个 Observable，包含所有注册的 RPC 目标。
   * 使用 ReplaySubject 实现，新订阅者可以接收到历史注册的目标。
   *
   * @template T - RPC 目标类型
   * @returns RPC 目标的 Observable
   *
   * @example
   * ```typescript
   * // 订阅 RPC 目标
   * modulesContainer.getRpcTargetRegistry<RpcTarget>().subscribe(target => {
   *   console.log('New RPC target registered:', target);
   *   // 处理新注册的 RPC 目标
   * });
   * ```
   */
  public getRpcTargetRegistry<T>(): Observable<T> {
    return this._rpcTargetRegistry$.asObservable();
  }

  /**
   * 添加 RPC 目标
   *
   * 将新的 RPC 目标添加到注册表中。
   * 所有订阅者都会收到新目标的通知。
   *
   * @template T - RPC 目标类型
   * @param target - 要添加的 RPC 目标
   *
   * @example
   * ```typescript
   * // 注册新的 RPC 目标
   * const rpcTarget = {
   *   pattern: 'user.create',
   *   handler: createUserHandler
   * };
   * modulesContainer.addRpcTarget(rpcTarget);
   * ```
   */
  public addRpcTarget<T>(target: T): void {
    this._rpcTargetRegistry$.next(target);
  }
}
