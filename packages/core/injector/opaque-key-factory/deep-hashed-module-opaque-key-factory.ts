/**
 * 深度哈希模块不透明键工厂
 *
 * 使用模块内容的深度哈希生成唯一标识符。
 * 相同内容的模块会生成相同的 ID，即使是不同的对象引用。
 *
 * 优点：
 * - 确定性：相同配置的模块总是生成相同的 ID
 * - 适合快照测试和热重载
 *
 * 缺点：
 * - 性能开销：需要序列化整个模块配置
 * - 大型模块可能导致警告
 *
 * @example
 * ```typescript
 * const factory = new DeepHashedModuleOpaqueKeyFactory();
 *
 * // 相同配置的动态模块生成相同 ID
 * const id1 = factory.createForDynamic(ConfigModule, { isGlobal: true }, ref1);
 * const id2 = factory.createForDynamic(ConfigModule, { isGlobal: true }, ref2);
 * // id1 === id2
 * ```
 *
 * @module
 */

import { DynamicModule } from '@nestjs/common/interfaces/modules/dynamic-module.interface';
import { Type } from '@nestjs/common/interfaces/type.interface';
import { Logger } from '@nestjs/common/services/logger.service';
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
import { isFunction, isSymbol } from '@nestjs/common/utils/shared.utils';
import { createHash } from 'crypto';
import stringify from 'fast-safe-stringify';
import { ModuleOpaqueKeyFactory } from './interfaces/module-opaque-key-factory.interface';

/** 类字符串前缀 */
const CLASS_STR = 'class ';
/** 类字符串前缀长度 */
const CLASS_STR_LEN = CLASS_STR.length;

/**
 * 深度哈希模块不透明键工厂类
 *
 * 通过深度序列化和哈希模块配置来生成唯一 ID。
 * 适用于需要确定性 ID 的场景，如快照模式。
 *
 * @example
 * ```typescript
 * const factory = new DeepHashedModuleOpaqueKeyFactory();
 *
 * // 静态模块
 * const staticId = factory.createForStatic(UserModule);
 *
 * // 动态模块
 * const dynamicId = factory.createForDynamic(
 *   ConfigModule,
 *   {
 *     isGlobal: true,
 *     providers: [ConfigService]
 *   },
 *   dynamicModuleRef
 * );
 *
 * // 性能注意事项
 * // 如果动态模块包含大型对象，可能会收到警告：
 * // "The module 'ConfigModule' is taking 15.00ms to serialize..."
 * ```
 */
export class DeepHashedModuleOpaqueKeyFactory implements ModuleOpaqueKeyFactory {
  /** 模块 ID 缓存（使用 WeakMap 避免内存泄漏） */
  private readonly moduleIdsCache = new WeakMap<Type<unknown>, string>();
  /** 模块令牌缓存 */
  private readonly moduleTokenCache = new Map<string, string>();
  /** 日志记录器 */
  private readonly logger = new Logger(DeepHashedModuleOpaqueKeyFactory.name, {
    timestamp: true,
  });

  /**
   * 为静态模块创建不透明键
   *
   * 使用模块 ID 和名称生成哈希值。
   *
   * @param moduleCls - 模块类
   * @returns 模块唯一标识符
   */
  public createForStatic(moduleCls: Type): string {
    const moduleId = this.getModuleId(moduleCls);
    const moduleName = this.getModuleName(moduleCls);

    const key = `${moduleId}_${moduleName}`;
    // 检查缓存
    if (this.moduleTokenCache.has(key)) {
      return this.moduleTokenCache.get(key)!;
    }

    const hash = this.hashString(key);
    this.moduleTokenCache.set(key, hash);
    return hash;
  }

  /**
   * 为动态模块创建不透明键
   *
   * 深度序列化模块配置并生成哈希值。
   * 如果序列化时间超过 10ms，会输出性能警告。
   *
   * @param moduleCls - 模块类
   * @param dynamicMetadata - 动态元数据
   * @returns 模块唯一标识符
   */
  public createForDynamic(
    moduleCls: Type<unknown>,
    dynamicMetadata: Omit<DynamicModule, 'module'>,
  ): string {
    const moduleId = this.getModuleId(moduleCls);
    const moduleName = this.getModuleName(moduleCls);

    // 构建不透明令牌对象
    const opaqueToken = {
      id: moduleId,
      module: moduleName,
      dynamic: dynamicMetadata,
    };

    // 测量序列化时间
    const start = performance.now();
    const opaqueTokenString = this.getStringifiedOpaqueToken(opaqueToken);
    const timeSpentInMs = performance.now() - start;

    // 性能警告
    if (timeSpentInMs > 10) {
      const formattedTimeSpent = timeSpentInMs.toFixed(2);
      this.logger.warn(
        `模块 "${opaqueToken.module}" 序列化耗时 ${formattedTimeSpent}ms，这可能是由于模块中静态分配了较大的对象。考虑将 "moduleIdGeneratorAlgorithm" 选项改为 "reference" 以提高性能。`,
      );
    }

    return this.hashString(opaqueTokenString);
  }

  /**
   * 获取字符串化的不透明令牌
   *
   * 使用 fast-safe-stringify 处理循环引用和特殊值。
   *
   * @param opaqueToken - 不透明令牌对象
   * @returns 字符串化结果
   */
  public getStringifiedOpaqueToken(opaqueToken: object | undefined): string {
    // 使用 safeStringify 代替 JSON.stringify 以支持循环动态模块
    // replacer 函数用于获取真实的类名而不是统一的 "Function"
    return opaqueToken ? stringify(opaqueToken, this.replacer) : '';
  }

  /**
   * 获取模块 ID
   *
   * 每个模块类只生成一次 ID，之后从缓存返回。
   *
   * @param metatype - 模块元类型
   * @returns 模块 ID
   */
  public getModuleId(metatype: Type<unknown>): string {
    let moduleId = this.moduleIdsCache.get(metatype);
    if (moduleId) {
      return moduleId;
    }
    moduleId = randomStringGenerator();
    this.moduleIdsCache.set(metatype, moduleId);
    return moduleId;
  }

  /**
   * 获取模块名称
   *
   * @param metatype - 模块元类型
   * @returns 模块名称
   */
  public getModuleName(metatype: Type<any>): string {
    return metatype.name;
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
   * JSON 序列化替换器函数
   *
   * 处理函数和 Symbol 等特殊值：
   * - 类：返回类名
   * - 普通函数：返回函数字符串
   * - Symbol：返回 Symbol 字符串
   *
   * @param key - 键名
   * @param value - 值
   * @returns 替换后的值
   * @private
   */
  private replacer(key: string, value: any) {
    if (isFunction(value)) {
      const funcAsString = value.toString();
      const isClass = funcAsString.slice(0, CLASS_STR_LEN) === CLASS_STR;
      if (isClass) {
        return value.name;
      }
      return funcAsString;
    }
    if (isSymbol(value)) {
      return value.toString();
    }
    return value;
  }
}
