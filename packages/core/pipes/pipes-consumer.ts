/**
 * @fileoverview 管道消费者
 * @module @nestjs/core/pipes/pipes-consumer
 *
 * 该文件提供了 PipesConsumer 类，负责执行管道链并对数据进行转换处理。
 * 管道消费者是 NestJS 管道系统的核心执行器，它按顺序调用每个管道的 transform 方法。
 *
 * 管道执行流程：
 * 1. 接收原始输入值和参数元数据
 * 2. 将参数类型枚举转换为字符串标识
 * 3. 按顺序依次执行管道链中的每个管道
 * 4. 前一个管道的输出作为下一个管道的输入
 * 5. 返回最终转换后的值
 *
 * @example 管道链执行示例
 * ```typescript
 * // 假设有以下管道链
 * @Controller('users')
 * export class UsersController {
 *   @Get(':id')
 *   findOne(
 *     @Param('id', TrimPipe, ParseIntPipe, PositiveNumberPipe)
 *     id: number
 *   ) {
 *     return { id };
 *   }
 * }
 *
 * // 执行流程：
 * // 1. 原始值: " 123 " (带空格的字符串)
 * // 2. TrimPipe 处理后: "123" (去除空格)
 * // 3. ParseIntPipe 处理后: 123 (转为数字)
 * // 4. PositiveNumberPipe 验证: 123 (确保为正数)
 * // 5. 最终传递给控制器方法的值: 123
 * ```
 */

import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { ArgumentMetadata, PipeTransform } from '@nestjs/common/interfaces';
import { ParamsTokenFactory } from './params-token-factory';

/**
 * 管道消费者类
 *
 * 负责执行管道链，将一组管道按顺序应用到输入值上。
 * 每个管道的输出会成为下一个管道的输入，形成链式处理。
 *
 * @example 理解管道链的工作原理
 * ```typescript
 * import { PipeTransform, Injectable } from '@nestjs/common';
 *
 * // 第一个管道：去除空格
 * @Injectable()
 * class TrimPipe implements PipeTransform<string, string> {
 *   transform(value: string) {
 *     return value.trim();
 *   }
 * }
 *
 * // 第二个管道：转换为大写
 * @Injectable()
 * class UpperCasePipe implements PipeTransform<string, string> {
 *   transform(value: string) {
 *     return value.toUpperCase();
 *   }
 * }
 *
 * // 使用管道链
 * @Controller('example')
 * class ExampleController {
 *   @Get()
 *   process(@Query('name', TrimPipe, UpperCasePipe) name: string) {
 *     // 输入: "  hello  " -> TrimPipe -> "hello" -> UpperCasePipe -> "HELLO"
 *     return { name }; // { name: "HELLO" }
 *   }
 * }
 * ```
 */
export class PipesConsumer {
  /**
   * 参数令牌工厂实例
   * 用于将路由参数类型枚举转换为字符串标识
   */
  private readonly paramsTokenFactory = new ParamsTokenFactory();

  /**
   * 应用管道链处理输入值
   *
   * 该方法首先将参数类型枚举转换为字符串，然后调用 applyPipes 执行管道链。
   *
   * @template TInput - 输入值的类型
   * @param value - 要处理的输入值
   * @param metadata - 参数元数据，包含 metatype（参数的类型）、type（参数来源类型）、data（参数名称）
   * @param pipes - 要执行的管道数组
   * @returns 经过所有管道处理后的值
   *
   * @example
   * ```typescript
   * const consumer = new PipesConsumer();
   *
   * // 模拟处理一个请求体参数
   * const result = await consumer.apply(
   *   { name: ' John ' },
   *   {
   *     metatype: CreateUserDto,
   *     type: RouteParamtypes.BODY,
   *     data: undefined
   *   },
   *   [new ValidationPipe(), new TrimPipe()]
   * );
   * ```
   */
  public async apply<TInput = unknown>(
    value: TInput,
    { metatype, type, data }: ArgumentMetadata,
    pipes: PipeTransform[],
  ) {
    const token = this.paramsTokenFactory.exchangeEnumForString(
      type as any as RouteParamtypes,
    );
    return this.applyPipes(value, { metatype, type: token, data }, pipes);
  }

  /**
   * 执行管道链并返回处理后的值
   *
   * 使用 reduce 方法按顺序执行每个管道，前一个管道的输出作为下一个管道的输入。
   * 由于管道的 transform 方法可能是异步的，所以整个处理过程是异步的。
   *
   * @template TInput - 输入值的类型
   * @param value - 初始输入值
   * @param metadata - 包含 metatype（参数类型）、type（参数来源）、data（参数名称）的对象
   * @param transforms - 要执行的管道数组
   * @returns Promise，解析为最终处理后的值
   *
   * @example 管道链执行的内部原理
   * ```typescript
   * // 假设有两个管道：TrimPipe 和 ParseIntPipe
   * // 输入值: "  42  "
   * //
   * // 执行过程（伪代码）：
   * // 第一次迭代:
   * //   deferredValue = Promise.resolve("  42  ")
   * //   val = await deferredValue = "  42  "
   * //   result = TrimPipe.transform("  42  ", metadata) = "42"
   * //   返回: "42"
   * //
   * // 第二次迭代:
   * //   deferredValue = Promise.resolve("42")
   * //   val = await deferredValue = "42"
   * //   result = ParseIntPipe.transform("42", metadata) = 42
   * //   返回: 42
   * //
   * // 最终结果: 42
   * ```
   *
   * @example 异步管道示例
   * ```typescript
   * @Injectable()
   * class AsyncValidationPipe implements PipeTransform {
   *   async transform(value: any, metadata: ArgumentMetadata) {
   *     // 异步验证，如检查数据库中是否存在
   *     const exists = await this.repository.exists(value.id);
   *     if (!exists) {
   *       throw new NotFoundException('资源不存在');
   *     }
   *     return value;
   *   }
   * }
   * ```
   */
  public async applyPipes<TInput = unknown>(
    value: TInput,
    { metatype, type, data }: { metatype: any; type?: any; data?: any },
    transforms: PipeTransform[],
  ) {
    return transforms.reduce(async (deferredValue, pipe) => {
      const val = await deferredValue;
      const result = pipe.transform(val, { metatype, type, data });
      return result;
    }, Promise.resolve(value));
  }
}
