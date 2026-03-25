/**
 * 模块不透明键工厂接口
 *
 * 定义创建模块唯一标识符的工厂接口。
 * 不同的实现策略会产生不同特性的模块 ID。
 *
 * 实现策略：
 * - ByReferenceModuleOpaqueKeyFactory: 基于引用生成 ID
 * - DeepHashedModuleOpaqueKeyFactory: 基于内容深度哈希生成 ID
 *
 * @example
 * ```typescript
 * // 实现自定义的键工厂
 * class CustomModuleOpaqueKeyFactory implements ModuleOpaqueKeyFactory {
 *   createForStatic(moduleCls: Type): string {
 *     return `static_${moduleCls.name}_${Date.now()}`;
 *   }
 *
 *   createForDynamic(
 *     moduleCls: Type,
 *     dynamicMetadata: Omit<DynamicModule, 'module'>
 *   ): string {
 *     return `dynamic_${moduleCls.name}_${JSON.stringify(dynamicMetadata)}`;
 *   }
 * }
 * ```
 *
 * @module
 */

import { DynamicModule } from '@nestjs/common/interfaces/modules/dynamic-module.interface';
import { ForwardReference } from '@nestjs/common/interfaces/modules/forward-reference.interface';
import { Type } from '@nestjs/common/interfaces/type.interface';

/**
 * 模块不透明键工厂接口
 *
 * 用于生成模块的唯一标识符。
 * 这些标识符用于在模块容器中唯一标识每个模块。
 *
 * @example
 * ```typescript
 * // 使用工厂创建模块 ID
 * const factory: ModuleOpaqueKeyFactory = new DeepHashedModuleOpaqueKeyFactory();
 *
 * // 为静态模块创建 ID
 * const staticId = factory.createForStatic(UserModule, UserModule);
 *
 * // 为动态模块创建 ID
 * const dynamicId = factory.createForDynamic(
 *   ConfigModule,
 *   { isGlobal: true },
 *   ConfigModule.forRoot({ isGlobal: true })
 * );
 * ```
 */
export interface ModuleOpaqueKeyFactory {
  /**
   * 为静态模块创建唯一的不透明键
   *
   * @param moduleCls - 静态模块类
   * @param originalRef - 原始对象引用。大多数情况下与 moduleCls 相同
   * @returns 唯一的模块标识符
   *
   * @example
   * ```typescript
   * // 为普通模块创建 ID
   * const id = factory.createForStatic(UserModule, UserModule);
   *
   * // 为前向引用模块创建 ID
   * const ref = forwardRef(() => CircularModule);
   * const id = factory.createForStatic(CircularModule, ref);
   * ```
   */
  createForStatic(
    moduleCls: Type,
    originalRef: Type | ForwardReference,
  ): string;

  /**
   * 为动态模块创建唯一的不透明键
   *
   * @param moduleCls - 动态模块类引用
   * @param dynamicMetadata - 动态模块元数据（不包含 module 属性）
   * @param originalRef - 原始对象引用
   * @returns 唯一的模块标识符
   *
   * @example
   * ```typescript
   * // 为动态模块创建 ID
   * const dynamicModule = ConfigModule.forRoot({
   *   isGlobal: true,
   *   envFilePath: '.env'
   * });
   *
   * const id = factory.createForDynamic(
   *   ConfigModule,
   *   { isGlobal: true, envFilePath: '.env' },
   *   dynamicModule
   * );
   * ```
   */
  createForDynamic(
    moduleCls: Type<unknown>,
    dynamicMetadata: Omit<DynamicModule, 'module'>,
    originalRef: DynamicModule | ForwardReference,
  ): string;
}
