/**
 * 模块配置键验证工具
 *
 * 该模块提供了验证 @Module() 装饰器配置属性的功能。
 * 确保开发者只使用有效的模块元数据属性，
 * 帮助在开发阶段发现配置错误。
 *
 * @module validate-module-keys.util
 *
 * @description
 * @Module() 装饰器接受一个配置对象，但只有特定的属性是有效的:
 * - imports: 导入的模块
 * - exports: 导出的提供者/模块
 * - controllers: 控制器
 * - providers: 提供者
 *
 * 任何其他属性都是无效的，会导致抛出错误。
 * 这可以防止拼写错误或使用不存在的配置选项。
 *
 * @example 有效的模块配置
 * ```typescript
 * @Module({
 *   imports: [DatabaseModule],
 *   controllers: [UsersController],
 *   providers: [UsersService],
 *   exports: [UsersService],
 * })
 * export class UsersModule {}
 * ```
 *
 * @example 无效的模块配置（会抛出错误）
 * ```typescript
 * @Module({
 *   imports: [DatabaseModule],
 *   controllers: [UsersController],
 *   provider: [UsersService],  // 错误！应该是 'providers'
 * })
 * export class UsersModule {}
 * // 抛出: "Invalid property 'provider' passed into the @Module() decorator."
 * ```
 *
 * @example 另一个无效示例
 * ```typescript
 * @Module({
 *   components: [MyComponent],  // 错误！'components' 不是有效属性
 * })
 * export class BadModule {}
 * // 抛出: "Invalid property 'components' passed into the @Module() decorator."
 * ```
 */
import { MODULE_METADATA as metadataConstants } from '../constants';

/**
 * 生成无效模块配置错误消息
 *
 * 使用模板字符串标签函数格式创建错误消息。
 *
 * @param text - 模板字符串数组（未使用）
 * @param property - 无效的属性名
 * @returns 格式化的错误消息
 *
 * @example
 * ```typescript
 * const message = INVALID_MODULE_CONFIG_MESSAGE`${'unknownKey'}`;
 * // 返回: "Invalid property 'unknownKey' passed into the @Module() decorator."
 * ```
 */
export const INVALID_MODULE_CONFIG_MESSAGE = (
  text: TemplateStringsArray,
  property: string,
) => `Invalid property '${property}' passed into the @Module() decorator.`;

/**
 * 有效的模块元数据键列表
 *
 * 这些是 @Module() 装饰器唯一接受的属性:
 * - IMPORTS: 'imports' - 导入其他模块
 * - EXPORTS: 'exports' - 导出提供者供其他模块使用
 * - CONTROLLERS: 'controllers' - 注册控制器
 * - PROVIDERS: 'providers' - 注册提供者
 */
const metadataKeys = [
  metadataConstants.IMPORTS,
  metadataConstants.EXPORTS,
  metadataConstants.CONTROLLERS,
  metadataConstants.PROVIDERS,
];

/**
 * 验证模块配置键
 *
 * 检查提供给 @Module() 装饰器的所有属性是否有效。
 * 如果发现任何无效属性，立即抛出错误。
 *
 * @param keys - 模块配置对象的所有键名数组
 *
 * @throws Error 当发现无效属性时抛出，消息包含无效属性名
 *
 * @example 内部使用方式
 * ```typescript
 * // 在 @Module() 装饰器内部
 * function Module(metadata: ModuleMetadata): ClassDecorator {
 *   const keys = Object.keys(metadata);
 *   validateModuleKeys(keys);  // 验证所有键
 *
 *   return (target: Function) => {
 *     // 设置元数据...
 *   };
 * }
 * ```
 *
 * @example 验证通过
 * ```typescript
 * // 有效的键
 * validateModuleKeys(['imports', 'controllers', 'providers', 'exports']);
 * // 不抛出错误
 *
 * // 部分有效键
 * validateModuleKeys(['providers']);
 * // 不抛出错误
 * ```
 *
 * @example 验证失败
 * ```typescript
 * // 包含无效键
 * validateModuleKeys(['providers', 'components']);
 * // 抛出: Error("Invalid property 'components' passed into the @Module() decorator.")
 *
 * // 拼写错误
 * validateModuleKeys(['importss']);
 * // 抛出: Error("Invalid property 'importss' passed into the @Module() decorator.")
 * ```
 *
 * @remarks
 * - 验证是严格的，只允许已知的四个属性
 * - 发现第一个无效属性就会立即抛出错误
 * - 空数组会通过验证（没有属性需要验证）
 * - 这有助于在应用启动时快速发现配置错误
 */
export function validateModuleKeys(keys: string[]) {
  /**
   * 验证单个键
   * @param key - 要验证的属性名
   * @throws Error 如果键不在有效列表中
   */
  const validateKey = (key: string) => {
    if (metadataKeys.includes(key)) {
      return;
    }
    throw new Error(INVALID_MODULE_CONFIG_MESSAGE`${key}`);
  };

  // 验证每个键
  keys.forEach(validateKey);
}
