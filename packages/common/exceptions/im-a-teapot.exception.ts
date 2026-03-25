import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * ImATeapotException - 我是茶壶异常 (HTTP 418)
 *
 * 这是一个愚人节彩蛋状态码，源自 1998 年的 HTCPCP（超文本咖啡壶控制协议）。
 * 当尝试用茶壶煮咖啡时应返回此状态码，因为"茶壶不能煮咖啡"。
 *
 * ## HTTP 状态码
 * **418 I'm a teapot** - 我是茶壶（RFC 2324 愚人节玩笑）
 *
 * ## 关于这个状态码
 * 虽然是一个玩笑，但 418 状态码实际上被纳入了 HTTP 规范中。
 * 一些网站和 API 会在特殊情况下返回此状态码，通常用于幽默目的或作为彩蛋。
 *
 * ## 实际使用场景
 * - 网站彩蛋或幽默响应
 * - 拒绝不合理的请求
 * - API 的愚人节活动
 * - 测试和调试目的
 *
 * ## 代码示例
 *
 * ```typescript
 * import { ImATeapotException, Controller, Post, Body } from '@nestjs/common';
 *
 * @Controller('coffee')
 * export class CoffeeController {
 *   @Post('brew')
 *   brewCoffee(@Body() body: { device: string }) {
 *     if (body.device === 'teapot') {
 *       throw new ImATeapotException('抱歉，我是茶壶，不能煮咖啡！');
 *       // 响应: { "statusCode": 418, "message": "抱歉，我是茶壶，不能煮咖啡！", "error": "I'm a teapot" }
 *     }
 *     return { message: '正在为您煮咖啡...' };
 *   }
 * }
 *
 * // 愚人节彩蛋
 * @Controller('api')
 * export class EasterEggController {
 *   @Get('coffee')
 *   getCoffee() {
 *     const today = new Date();
 *     // 4月1日愚人节
 *     if (today.getMonth() === 3 && today.getDate() === 1) {
 *       throw new ImATeapotException({
 *         message: "I'm a teapot",
 *         hint: '短且矮，这是我的壶嘴，这是我的把手...',
 *         documentation: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/418'
 *       });
 *     }
 *     return this.coffeeService.pour();
 *   }
 * }
 *
 * // 测试目的
 * @Get('teapot')
 * getTeapot() {
 *   throw new ImATeapotException();
 *   // 响应: { "statusCode": 418, "message": "I'm a teapot" }
 * }
 * ```
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/418
 * @see https://www.rfc-editor.org/rfc/rfc2324
 * @publicApi
 */
export class ImATeapotException extends HttpException {
  /**
   * 创建一个 ImATeapotException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = `I'm a teapot`,
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.I_AM_A_TEAPOT,
      ),
      HttpStatus.I_AM_A_TEAPOT,
      httpExceptionOptions,
    );
  }
}
