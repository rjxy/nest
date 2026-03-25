/**
 * 装饰器参数验证工具
 *
 * 该模块提供了验证装饰器参数的功能。
 * 在 NestJS 中，许多装饰器接受数组参数（如 @UseGuards、@UsePipes 等），
 * 此工具确保传入的每个参数都符合预期类型，提供清晰的错误信息。
 *
 * @module validate-each.util
 *
 * @description
 * 验证机制:
 * 1. 遍历数组中的每个元素
 * 2. 使用提供的谓词函数检查每个元素
 * 3. 如果任何元素验证失败，抛出详细的错误信息
 *
 * 这有助于开发者在开发阶段快速发现配置错误，
 * 而不是在运行时遇到难以理解的错误。
 *
 * @example 验证失败的错误信息
 * ```typescript
 * // 当传入无效的守卫时
 * @UseGuards('notAGuard')  // 错误！
 * class MyController {}
 *
 * // 抛出错误:
 * // "Invalid guard passed to UseGuards() decorator (MyController)."
 * ```
 *
 * @example 在自定义装饰器中使用
 * ```typescript
 * import { validateEach } from '@nestjs/common/utils/validate-each.util';
 * import { isFunction } from '@nestjs/common/utils/shared.utils';
 *
 * function UseValidators(...validators: Type<Validator>[]) {
 *   return (target: Function) => {
 *     // 验证每个参数都是函数（类）
 *     validateEach(
 *       target,
 *       validators,
 *       isFunction,
 *       'UseValidators',
 *       'validator'
 *     );
 *
 *     // 设置元数据...
 *   };
 * }
 *
 * // 正确使用
 * @UseValidators(EmailValidator, PhoneValidator)
 * class UserDto {}
 *
 * // 错误使用 - 会抛出 InvalidDecoratorItemException
 * @UseValidators('notAValidator')
 * class BadDto {}
 * ```
 */

/**
 * 无效装饰器项异常
 *
 * 当装饰器接收到无效的参数时抛出此异常。
 * 提供详细的错误信息，包括装饰器名称、无效项类型和上下文。
 *
 * @example 错误信息格式
 * ```typescript
 * // 构造: new InvalidDecoratorItemException('UseGuards', 'guard', 'UsersController')
 * // 消息: "Invalid guard passed to UseGuards() decorator (UsersController)."
 * ```
 */
export class InvalidDecoratorItemException extends Error {
  /**
   * 存储错误消息
   */
  private readonly msg: string;

  /**
   * 创建无效装饰器项异常实例
   *
   * @param decorator - 装饰器名称（如 'UseGuards'、'UsePipes'）
   * @param item - 无效项的类型描述（如 'guard'、'pipe'、'interceptor'）
   * @param context - 使用装饰器的上下文（通常是类名或方法名）
   *
   * @example
   * ```typescript
   * throw new InvalidDecoratorItemException(
   *   'UseInterceptors',
   *   'interceptor',
   *   'CatsController'
   * );
   * // 抛出: "Invalid interceptor passed to UseInterceptors() decorator (CatsController)."
   * ```
   */
  constructor(decorator: string, item: string, context: string) {
    const message = `Invalid ${item} passed to ${decorator}() decorator (${context}).`;
    super(message);

    this.msg = message;
  }

  /**
   * 获取错误消息
   *
   * @returns 格式化的错误消息字符串
   *
   * @example
   * ```typescript
   * const error = new InvalidDecoratorItemException('UseGuards', 'guard', 'AppController');
   * console.log(error.what());
   * // 输出: "Invalid guard passed to UseGuards() decorator (AppController)."
   * ```
   */
  public what(): string {
    return this.msg;
  }
}

/**
 * 验证数组中的每个元素
 *
 * 遍历数组，使用谓词函数检查每个元素。
 * 如果任何元素验证失败，抛出 InvalidDecoratorItemException。
 *
 * @param context - 包含 name 属性的上下文对象（通常是类或方法）
 * @param arr - 要验证的数组
 * @param predicate - 验证函数，返回 true 表示验证通过
 * @param decorator - 装饰器名称，用于错误消息
 * @param item - 项目类型描述，用于错误消息
 *
 * @returns 如果所有元素验证通过返回 true
 *
 * @throws InvalidDecoratorItemException 当任何元素验证失败时抛出
 *
 * @example 在 @UseGuards 装饰器中的使用
 * ```typescript
 * function UseGuards(...guards: (Type<CanActivate> | CanActivate)[]) {
 *   return (target: Function) => {
 *     // 验证所有守卫都是函数或对象
 *     validateEach(
 *       target,                           // 上下文
 *       guards,                           // 要验证的数组
 *       (guard) => isFunction(guard) || isObject(guard),  // 谓词
 *       'UseGuards',                      // 装饰器名称
 *       'guard'                           // 项目类型
 *     );
 *
 *     extendArrayMetadata(GUARDS_METADATA, guards, target);
 *   };
 * }
 * ```
 *
 * @example 验证管道
 * ```typescript
 * validateEach(
 *   target,
 *   pipes,
 *   (pipe) => isFunction(pipe) || isObject(pipe),
 *   'UsePipes',
 *   'pipe'
 * );
 * ```
 *
 * @example 没有上下文时跳过验证
 * ```typescript
 * // 如果 context 或 context.name 不存在，验证会被跳过
 * validateEach(null, [1, 2, 3], isNumber, 'Test', 'number');
 * // 返回 true，不进行实际验证
 * ```
 *
 * @remarks
 * - 如果 context 或 context.name 为空，函数会跳过验证并返回 true
 * - 这是为了处理匿名类或方法的情况
 * - 验证在第一个失败时就会抛出异常
 */
export function validateEach(
  context: { name: string },
  arr: any[],
  predicate: Function,
  decorator: string,
  item: string,
): boolean {
  // 如果没有上下文名称，跳过验证
  if (!context || !context.name) {
    return true;
  }

  // 检查是否有任何元素未通过验证
  const errors = arr.some(str => !predicate(str));

  if (errors) {
    throw new InvalidDecoratorItemException(decorator, item, context.name);
  }

  return true;
}
