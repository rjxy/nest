import { Injectable } from '../decorators/core/injectable.decorator';
import { Optional } from '../decorators/core/optional.decorator';
import { HttpStatus } from '../enums/http-status.enum';
import {
  ArgumentMetadata,
  PipeTransform,
} from '../interfaces/features/pipe-transform.interface';
import {
  ErrorHttpStatusCode,
  HttpErrorByCode,
} from '../utils/http-error-by-code.util';
import { isNil, isString } from '../utils/shared.utils';

/**
 * ParseUUIDPipe 的配置选项接口
 *
 * @publicApi
 */
export interface ParseUUIDPipeOptions {
  /**
   * 要验证的 UUID 版本
   * 支持版本 3、4、5、7，不指定则接受所有版本
   */
  version?: '3' | '4' | '5' | '7';

  /**
   * 验证失败时响应的 HTTP 状态码
   */
  errorHttpStatusCode?: ErrorHttpStatusCode;

  /**
   * 自定义异常工厂函数
   * 当验证失败时，该函数返回要抛出的异常对象
   * @param error - 错误消息
   * @returns 异常对象
   */
  exceptionFactory?: (errors: string) => any;

  /**
   * 如果为 true，当值未提供时管道将返回 null 或 undefined
   * @default false
   */
  optional?: boolean;
}

/**
 * ParseUUIDPipe - UUID 解析管道
 *
 * 验证字符串是否为有效的 UUID（通用唯一标识符）格式。
 * 支持 UUID v3、v4、v5、v7，也可以不指定版本接受所有标准 UUID。
 *
 * UUID 格式说明：
 * - UUID v3：基于 MD5 哈希的命名空间 UUID
 * - UUID v4：随机生成的 UUID（最常用）
 * - UUID v5：基于 SHA-1 哈希的命名空间 UUID
 * - UUID v7：基于时间戳的 UUID（新标准）
 *
 * UUID 格式：xxxxxxxx-xxxx-Mxxx-Nxxx-xxxxxxxxxxxx
 * - M 位表示版本号
 * - N 位表示变体（通常为 8、9、A、B）
 *
 * 使用示例：
 * ```typescript
 * import { ParseUUIDPipe } from '@nestjs/common';
 *
 * @Controller('resources')
 * export class ResourcesController {
 *   // 示例1：基本用法 - 接受任何版本的 UUID
 *   // GET /resources/550e8400-e29b-41d4-a716-446655440000
 *   @Get(':id')
 *   findOne(@Param('id', ParseUUIDPipe) id: string) {
 *     return this.resourcesService.findOne(id);
 *   }
 *
 *   // 示例2：只接受 UUID v4
 *   @Get('v4/:id')
 *   findByUUIDv4(
 *     @Param('id', new ParseUUIDPipe({ version: '4' }))
 *     id: string,
 *   ) {
 *     return this.resourcesService.findOne(id);
 *   }
 *
 *   // 示例3：可选的 UUID 参数
 *   @Get()
 *   findAll(
 *     @Query('parentId', new ParseUUIDPipe({ optional: true }))
 *     parentId?: string,
 *   ) {
 *     return this.resourcesService.findAll(parentId);
 *   }
 *
 *   // 示例4：在请求体中验证 UUID
 *   @Post()
 *   create(
 *     @Body('categoryId', new ParseUUIDPipe({ version: '4' }))
 *     categoryId: string,
 *   ) {
 *     return this.resourcesService.create(categoryId);
 *   }
 *
 *   // 示例5：自定义错误消息
 *   @Delete(':id')
 *   remove(
 *     @Param('id', new ParseUUIDPipe({
 *       exceptionFactory: () =>
 *         new BadRequestException('请提供有效的资源 ID（UUID 格式）'),
 *     }))
 *     id: string,
 *   ) {
 *     return this.resourcesService.remove(id);
 *   }
 *
 *   // 示例6：使用 UUID v7（时间戳排序）
 *   @Get('latest/:id')
 *   findLatest(
 *     @Param('id', new ParseUUIDPipe({ version: '7' }))
 *     id: string,
 *   ) {
 *     return this.resourcesService.findLatest(id);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
@Injectable()
export class ParseUUIDPipe implements PipeTransform<string> {
  /**
   * 各版本 UUID 的正则表达式
   * - v3: 版本位为 3
   * - v4: 版本位为 4，变体位为 8、9、A、B
   * - v5: 版本位为 5，变体位为 8、9、A、B
   * - v7: 版本位为 7，变体位为 8、9、A、B
   * - all: 接受任何标准 UUID 格式
   */
  protected static uuidRegExps = {
    3: /^[0-9A-F]{8}-[0-9A-F]{4}-3[0-9A-F]{3}-[0-9A-F]{4}-[0-9A-F]{12}$/i,
    4: /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i,
    5: /^[0-9A-F]{8}-[0-9A-F]{4}-5[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i,
    7: /^[0-9A-F]{8}-[0-9A-F]{4}-7[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i,
    all: /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/i,
  };

  /**
   * 指定要验证的 UUID 版本
   */
  private readonly version: '3' | '4' | '5' | '7' | undefined;

  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (errors: string) => any;

  /**
   * 创建 ParseUUIDPipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(@Optional() protected readonly options?: ParseUUIDPipeOptions) {
    options = options || {};
    const {
      exceptionFactory,
      errorHttpStatusCode = HttpStatus.BAD_REQUEST,
      version,
    } = options;

    this.version = version;
    this.exceptionFactory =
      exceptionFactory ||
      (error => new HttpErrorByCode[errorHttpStatusCode](error));
  }

  /**
   * 转换方法 - 管道的核心处理逻辑
   *
   * @param value - 当前处理的路由参数值
   * @param metadata - 包含当前处理路由参数的元数据
   * @returns 验证通过后返回原始 UUID 字符串
   * @throws 如果值不是有效的 UUID 格式则抛出异常
   */
  async transform(value: string, metadata: ArgumentMetadata): Promise<string> {
    // 处理可选参数的空值情况
    if (isNil(value) && this.options?.optional) {
      return value;
    }
    // 验证 UUID 格式
    if (!this.isUUID(value, this.version)) {
      throw this.exceptionFactory(
        `Validation failed (uuid${
          this.version ? ` v ${this.version}` : ''
        } is expected)`,
      );
    }
    return value;
  }

  /**
   * 检查字符串是否为有效的 UUID
   *
   * @param str - 要验证的字符串
   * @param version - UUID 版本，默认为 'all'
   * @returns 如果是有效的 UUID 返回 true
   * @throws 如果传入的不是字符串则抛出异常
   */
  protected isUUID(str: unknown, version = 'all') {
    // 确保传入的是字符串类型
    if (!isString(str)) {
      throw this.exceptionFactory('The value passed as UUID is not a string');
    }
    // 获取对应版本的正则表达式并测试
    const pattern = ParseUUIDPipe.uuidRegExps[version];
    return pattern?.test(str);
  }
}
