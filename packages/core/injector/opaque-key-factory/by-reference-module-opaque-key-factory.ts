/**
 * 基于引用的模块不透明键工厂
 *
 * 使用对象引用生成模块唯一标识符。
 * 同一个模块对象引用始终返回相同的 ID。
 *
 * 生成策略：
 * - random: 完全随机生成（默认）
 * - shallow: 使用模块名称的哈希值
 *
 * 优点：
 * - 速度快（不需要序列化整个模块）
 * - 内存效率高
 *
 * 缺点：
 * - 不同运行时可能生成不同的 ID（random 策略）
 *
 * @example
 * ```typescript
 * // 使用随机策略（默认）
 * const factory = new ByReferenceModuleOpaqueKeyFactory();
 *
 * // 使用浅层策略
 * const factory = new ByReferenceModuleOpaqueKeyFactory({
 *   keyGenerationStrategy: 'shallow'
 * });
 *
 * // 创建模块 ID
 * const id = factory.createForStatic(UserModule);
 * ```
 *
 * @module
 */

import { DynamicModule } from '@nestjs/common/interfaces/modules/dynamic-module.interface';
import { ForwardReference } from '@nestjs/common/interfaces/modules/forward-reference.interface';
import { Type } from '@nestjs/common/interfaces/type.interface';
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
import { createHash } from 'crypto';
import { ModuleOpaqueKeyFactory } from './interfaces/module-opaque-key-factory.interface';

/**
 * 模块 ID 存储键
 * 用于在对象上缓存已生成的模块 ID
 */
const K_MODULE_ID = Symbol('K_MODULE_ID');

/**
 * 基于引用的模块不透明键工厂类
 *
 * 通过在原始引用对象上缓存 ID 来确保相同引用返回相同 ID。
 *
 * @example
 * ```typescript
 * // 创建工厂
 * const factory = new ByReferenceModuleOpaqueKeyFactory({
 *   keyGenerationStrategy: 'random' // 或 'shallow'
 * });
 *
 * // 为静态模块创建 ID
 * const id1 = factory.createForStatic(UserModule, UserModule);
 * const id2 = factory.createForStatic(UserModule, UserModule);
 * // id1 === id2（同一引用返回相同 ID）
 *
 * // 为动态模块创建 ID
 * const dynamicModule = ConfigModule.forRoot({ isGlobal: true });
 * const id = factory.createForDynamic(
 *   ConfigModule,
 *   { isGlobal: true },
 *   dynamicModule
 * );
 * ```
 */
export class ByReferenceModuleOpaqueKeyFactory implements ModuleOpaqueKeyFactory {
  /** 键生成策略 */
  private readonly keyGenerationStrategy: 'random' | 'shallow';

  /**
   * 构造函数
   *
   * @param options - 配置选项
   * @param options.keyGenerationStrategy - 键生成策略
   *   - 'random': 完全随机生成（默认）
   *   - 'shallow': 使用模块名称哈希
   */
  constructor(options?: { keyGenerationStrategy: 'random' | 'shallow' }) {
    this.keyGenerationStrategy = options?.keyGenerationStrategy ?? 'random';
  }

  /**
   * 为静态模块创建不透明键
   *
   * @param moduleCls - 模块类
   * @param originalRef - 原始引用（默认为 moduleCls）
   * @returns 模块唯一标识符
   */
  public createForStatic(
    moduleCls: Type,
    originalRef: Type | ForwardReference = moduleCls,
  ): string {
    return this.getOrCreateModuleId(moduleCls, undefined, originalRef);
  }

  /**
   * 为动态模块创建不透明键
   *
   * @param moduleCls - 模块类
   * @param dynamicMetadata - 动态元数据
   * @param originalRef - 原始引用
   * @returns 模块唯一标识符
   */
  public createForDynamic(
    moduleCls: Type<unknown>,
    dynamicMetadata: Omit<DynamicModule, 'module'>,
    originalRef: DynamicModule | ForwardReference,
  ): string {
    return this.getOrCreateModuleId(moduleCls, dynamicMetadata, originalRef);
  }

  /**
   * 获取或创建模块 ID
   *
   * 如果原始引用上已有缓存的 ID，直接返回。
   * 否则根据策略生成新 ID 并缓存。
   *
   * @param moduleCls - 模块类
   * @param dynamicMetadata - 动态元数据
   * @param originalRef - 原始引用
   * @returns 模块 ID
   * @private
   */
  private getOrCreateModuleId(
    moduleCls: Type<unknown>,
    dynamicMetadata: Partial<DynamicModule> | undefined,
    originalRef: Type | DynamicModule | ForwardReference,
  ): string {
    // 检查缓存
    if (originalRef[K_MODULE_ID]) {
      return originalRef[K_MODULE_ID];
    }

    let moduleId: string;
    if (this.keyGenerationStrategy === 'random') {
      // 随机策略：完全随机生成
      moduleId = this.generateRandomString();
    } else {
      // 浅层策略：使用哈希值
      const delimiter = ':';
      moduleId = dynamicMetadata
        ? `${this.generateRandomString()}${delimiter}${this.hashString(moduleCls.name + JSON.stringify(dynamicMetadata))}`
        : `${this.generateRandomString()}${delimiter}${this.hashString(moduleCls.toString())}`;
    }

    // 缓存 ID 到原始引用
    originalRef[K_MODULE_ID] = moduleId;
    return moduleId;
  }

  /**
   * 计算字符串的 SHA256 哈希值
   *
   * @param value - 输入字符串
   * @returns 哈希值
   * @private
   */
  private hashString(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  /**
   * 生成随机字符串
   *
   * @returns 随机字符串
   * @private
   */
  private generateRandomString(): string {
    return randomStringGenerator();
  }
}
