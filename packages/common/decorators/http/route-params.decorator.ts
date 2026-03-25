/**
 * @fileoverview HTTP 路由参数装饰器
 *
 * 本文件包含所有用于提取 HTTP 请求数据的参数装饰器。
 * 这些装饰器使得从请求对象中提取数据变得简单而声明式。
 *
 * 核心概念:
 * - 参数装饰器（Parameter Decorator）: 装饰函数参数，用于注入请求数据
 * - 数据提取: 从 req 对象的不同属性中提取数据
 * - 管道集成: 可以与 Pipe 配合使用，进行数据转换和验证
 *
 * 请求数据来源:
 * - @Body(): 请求体（POST/PUT/PATCH）
 * - @Query(): URL 查询参数
 * - @Param(): 路由参数（动态路由）
 * - @Headers(): 请求头
 * - @Request()/@Req(): 整个请求对象
 * - @Response()/@Res(): 响应对象
 *
 * 元数据存储:
 * - ROUTE_ARGS_METADATA: 存储路由参数的元数据
 * - RESPONSE_PASSTHROUGH_METADATA: 存储响应直通模式配置
 */

import {
  RESPONSE_PASSTHROUGH_METADATA,
  ROUTE_ARGS_METADATA,
} from '../../constants';
import { RouteParamtypes } from '../../enums/route-paramtypes.enum';
import { PipeTransform } from '../../index';
import { Type } from '../../interfaces';
import { isNil, isString } from '../../utils/shared.utils';

/**
 * @Response()/@Res() 装饰器的配置选项
 *
 * @example
 * ```typescript
 * // 直通模式：可以使用 res 对象，同时返回值也会被处理
 * @Get()
 * getData(@Res({ passthrough: true }) res: Response) {
 *   res.setHeader('X-Custom-Header', 'value');
 *   return { data: 'Hello' };  // 返回值仍然会被 NestJS 处理
 * }
 * ```
 */
export interface ResponseDecoratorOptions {
  /**
   * 是否启用直通模式
   *
   * - false（默认）: 使用 @Res() 后，必须手动发送响应（res.send()），
   *                  返回值会被忽略
   * - true: 可以使用 res 对象设置头部等，同时返回值仍会被 NestJS 处理
   *
   * @default false
   */
  passthrough: boolean;
}

/**
 * 参数数据类型
 * 可以是对象、字符串或数字
 */
export type ParamData = object | string | number;

/**
 * 路由参数元数据接口
 */
export interface RouteParamMetadata {
  /**
   * 参数在方法签名中的索引位置
   */
  index: number;

  /**
   * 参数的附加数据（如属性名）
   */
  data?: ParamData;
}

/**
 * 分配元数据的辅助函数
 *
 * 用于构建路由参数的元数据对象，格式为 { "paramtype:index": { index, data, pipes } }
 *
 * @param args 已存在的参数元数据
 * @param paramtype 参数类型（如 BODY、QUERY、PARAM 等）
 * @param index 参数索引
 * @param data 参数数据（如属性名）
 * @param pipes 应用于参数的管道
 * @returns 合并后的元数据对象
 */
export function assignMetadata<TParamtype = any, TArgs = any>(
  args: TArgs,
  paramtype: TParamtype,
  index: number,
  data?: ParamData,
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
) {
  return {
    ...args,
    [`${paramtype as string}:${index}`]: {
      index,
      data,
      pipes,
    },
  };
}

/**
 * 创建路由参数装饰器的工厂函数
 *
 * @param paramtype 参数类型枚举值
 * @returns 参数装饰器工厂
 */
function createRouteParamDecorator(paramtype: RouteParamtypes) {
  return (data?: ParamData): ParameterDecorator =>
    (target, key, index) => {
      // 获取已存在的参数元数据
      const args =
        Reflect.getMetadata(ROUTE_ARGS_METADATA, target.constructor, key!) ||
        {};

      // 合并新的参数元数据并存储
      Reflect.defineMetadata(
        ROUTE_ARGS_METADATA,
        assignMetadata<RouteParamtypes, Record<number, RouteParamMetadata>>(
          args,
          paramtype,
          index,
          data,
        ),
        target.constructor,
        key!,
      );
    };
}

/**
 * 创建支持管道的路由参数装饰器工厂函数
 *
 * @param paramtype 参数类型枚举值
 * @returns 支持管道的参数装饰器工厂
 */
const createPipesRouteParamDecorator =
  (paramtype: RouteParamtypes) =>
  (
    data?: any,
    ...pipes: (Type<PipeTransform> | PipeTransform)[]
  ): ParameterDecorator =>
  (target, key, index) => {
    // 获取已存在的参数元数据
    const args =
      Reflect.getMetadata(ROUTE_ARGS_METADATA, target.constructor, key!) || {};

    // 判断第一个参数是属性名还是管道
    const hasParamData = isNil(data) || isString(data);
    const paramData = hasParamData ? data : undefined;
    const paramPipes = hasParamData ? pipes : [data, ...pipes];

    // 存储参数元数据
    Reflect.defineMetadata(
      ROUTE_ARGS_METADATA,
      assignMetadata(args, paramtype, index, paramData!, ...paramPipes),
      target.constructor,
      key!,
    );
  };

/**
 * @Request() / @Req() 装饰器
 *
 * 提取整个请求对象并注入到参数中。
 * 请求对象包含所有请求信息（headers、body、query、params 等）。
 *
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * import { Request as ExpressRequest } from 'express';
 *
 * @Controller('users')
 * export class UsersController {
 *   @Get()
 *   findAll(@Request() req: ExpressRequest) {
 *     console.log('User-Agent:', req.headers['user-agent']);
 *     console.log('URL:', req.url);
 *     console.log('Method:', req.method);
 *     return { message: 'Hello' };
 *   }
 *
 *   // 使用别名 @Req()
 *   @Get('me')
 *   getMe(@Req() req: ExpressRequest) {
 *     return req.user;  // 假设通过 Passport 注入了 user
 *   }
 * }
 * ```
 */
export const Request: () => ParameterDecorator = createRouteParamDecorator(
  RouteParamtypes.REQUEST,
);

/**
 * @Response() / @Res() 装饰器
 *
 * 提取响应对象并注入到参数中。
 *
 * 重要提示:
 * - 使用 @Res() 后，NestJS 不会自动发送响应，你必须手动调用 res.send() 等方法
 * - 如果需要同时使用 res 和自动响应处理，使用 @Res({ passthrough: true })
 *
 * @param options 配置选项
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * import { Response as ExpressResponse } from 'express';
 *
 * @Controller('files')
 * export class FilesController {
 *   // 场景1: 手动控制响应
 *   @Get(':id')
 *   downloadFile(@Param('id') id: string, @Res() res: ExpressResponse) {
 *     const file = this.filesService.getFile(id);
 *     res.download(file.path, file.name);
 *     // 不需要 return，因为 res.download() 会发送响应
 *   }
 *
 *   // 场景2: 设置响应头但仍使用自动响应处理
 *   @Get('data')
 *   getData(@Res({ passthrough: true }) res: ExpressResponse) {
 *     res.setHeader('X-Custom-Header', 'custom-value');
 *     res.cookie('session', 'abc123');
 *     return { data: 'Hello' };  // 返回值会被自动处理
 *   }
 *
 *   // 场景3: 流式响应
 *   @Get('stream')
 *   streamData(@Res() res: ExpressResponse) {
 *     res.setHeader('Content-Type', 'text/event-stream');
 *     setInterval(() => {
 *       res.write(`data: ${Date.now()}\n\n`);
 *     }, 1000);
 *   }
 * }
 * ```
 */
export const Response: (
  options?: ResponseDecoratorOptions,
) => ParameterDecorator =
  (options?: ResponseDecoratorOptions) => (target, key, index) => {
    // 如果开启直通模式，存储标记
    if (options?.passthrough) {
      Reflect.defineMetadata(
        RESPONSE_PASSTHROUGH_METADATA,
        options?.passthrough,
        target.constructor,
        key!,
      );
    }
    return createRouteParamDecorator(RouteParamtypes.RESPONSE)()(
      target,
      key,
      index,
    );
  };

/**
 * @Next() 装饰器
 *
 * 提取 Express/Fastify 的 next 函数。
 * 主要用于中间件场景，允许将控制权传递给下一个处理器。
 *
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * @Controller('api')
 * export class ApiController {
 *   @Get('data')
 *   getData(@Next() next: () => void) {
 *     // 某些条件下跳过当前处理器
 *     if (someCondition) {
 *       return next();
 *     }
 *     return { data: 'processed' };
 *   }
 * }
 * ```
 */
export const Next: () => ParameterDecorator = createRouteParamDecorator(
  RouteParamtypes.NEXT,
);

/**
 * @Ip() 装饰器
 *
 * 提取请求的 IP 地址。
 *
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * @Controller('analytics')
 * export class AnalyticsController {
 *   @Post('track')
 *   track(@Ip() ip: string, @Body() event: TrackEventDto) {
 *     return this.analyticsService.track({
 *       ...event,
 *       ip,
 *     });
 *   }
 * }
 * ```
 */
export const Ip: () => ParameterDecorator = createRouteParamDecorator(
  RouteParamtypes.IP,
);

/**
 * @Session() 装饰器
 *
 * 提取请求的会话对象。
 * 需要配合 express-session 等会话中间件使用。
 *
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * @Controller('auth')
 * export class AuthController {
 *   @Post('login')
 *   login(@Session() session: any, @Body() loginDto: LoginDto) {
 *     // 验证用户...
 *     session.userId = user.id;
 *     session.isAuthenticated = true;
 *     return { success: true };
 *   }
 *
 *   @Post('logout')
 *   logout(@Session() session: any) {
 *     session.destroy();
 *     return { success: true };
 *   }
 * }
 * ```
 */
export const Session: () => ParameterDecorator = createRouteParamDecorator(
  RouteParamtypes.SESSION,
);

/**
 * @UploadedFile() 装饰器
 *
 * 提取单个上传的文件对象。
 * 需要配合 FileInterceptor 使用。
 *
 * @param fileKey 文件字段名（可选）
 * @param pipes 应用于文件的管道（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * import { FileInterceptor } from '@nestjs/platform-express';
 * import { Express } from 'express';
 *
 * @Controller('upload')
 * export class UploadController {
 *   // 基本用法
 *   @Post('avatar')
 *   @UseInterceptors(FileInterceptor('avatar'))
 *   uploadAvatar(@UploadedFile() file: Express.Multer.File) {
 *     console.log('文件名:', file.originalname);
 *     console.log('大小:', file.size);
 *     console.log('类型:', file.mimetype);
 *     return { filename: file.filename };
 *   }
 *
 *   // 使用管道验证文件
 *   @Post('image')
 *   @UseInterceptors(FileInterceptor('image'))
 *   uploadImage(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new MaxFileSizeValidator({ maxSize: 1024 * 1024 }),  // 1MB
 *           new FileTypeValidator({ fileType: 'image/jpeg' }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 * }
 * ```
 */
export function UploadedFile(): ParameterDecorator;
export function UploadedFile(
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function UploadedFile(
  fileKey?: string,
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function UploadedFile(
  fileKey?: string | (Type<PipeTransform> | PipeTransform),
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator {
  return createPipesRouteParamDecorator(RouteParamtypes.FILE)(
    fileKey,
    ...pipes,
  );
}

/**
 * @UploadedFiles() 装饰器
 *
 * 提取多个上传的文件对象。
 * 需要配合 FilesInterceptor 或 FileFieldsInterceptor 使用。
 *
 * @param pipes 应用于文件的管道（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * import { FilesInterceptor, FileFieldsInterceptor } from '@nestjs/platform-express';
 *
 * @Controller('upload')
 * export class UploadController {
 *   // 多个同名文件
 *   @Post('photos')
 *   @UseInterceptors(FilesInterceptor('photos', 10))  // 最多 10 个文件
 *   uploadPhotos(@UploadedFiles() files: Express.Multer.File[]) {
 *     return files.map(f => ({ filename: f.filename }));
 *   }
 *
 *   // 多个不同字段的文件
 *   @Post('documents')
 *   @UseInterceptors(FileFieldsInterceptor([
 *     { name: 'avatar', maxCount: 1 },
 *     { name: 'background', maxCount: 1 },
 *   ]))
 *   uploadDocuments(
 *     @UploadedFiles() files: {
 *       avatar?: Express.Multer.File[];
 *       background?: Express.Multer.File[];
 *     },
 *   ) {
 *     return {
 *       avatar: files.avatar?.[0]?.filename,
 *       background: files.background?.[0]?.filename,
 *     };
 *   }
 * }
 * ```
 */
export function UploadedFiles(): ParameterDecorator;
export function UploadedFiles(
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function UploadedFiles(
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator {
  return createPipesRouteParamDecorator(RouteParamtypes.FILES)(
    undefined,
    ...pipes,
  );
}

/**
 * @Headers() 装饰器
 *
 * 提取请求头信息。
 * 可以提取单个头字段或所有头信息。
 *
 * @param property 要提取的头字段名（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * @Controller('api')
 * export class ApiController {
 *   // 提取单个头字段
 *   @Get()
 *   getData(
 *     @Headers('authorization') auth: string,
 *     @Headers('user-agent') userAgent: string,
 *   ) {
 *     return { auth, userAgent };
 *   }
 *
 *   // 提取所有头信息
 *   @Get('info')
 *   getInfo(@Headers() headers: Record<string, string>) {
 *     return {
 *       contentType: headers['content-type'],
 *       acceptLanguage: headers['accept-language'],
 *     };
 *   }
 * }
 * ```
 */
export const Headers: (property?: string) => ParameterDecorator =
  createRouteParamDecorator(RouteParamtypes.HEADERS);

/**
 * @Query() 装饰器
 *
 * 提取 URL 查询参数。
 * 支持管道进行类型转换和验证。
 *
 * @param property 要提取的查询参数名（可选）
 * @param pipes 应用于参数的管道（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * // URL: GET /users?page=1&limit=10&search=john
 *
 * @Controller('users')
 * export class UsersController {
 *   // 提取单个参数
 *   @Get()
 *   findAll(
 *     @Query('page', ParseIntPipe) page: number,
 *     @Query('limit', ParseIntPipe) limit: number,
 *     @Query('search') search: string,
 *   ) {
 *     return this.usersService.findAll({ page, limit, search });
 *   }
 *
 *   // 提取所有查询参数
 *   @Get('search')
 *   search(@Query() query: SearchQueryDto) {
 *     return this.usersService.search(query);
 *   }
 *
 *   // 使用默认值
 *   @Get('list')
 *   list(
 *     @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
 *     @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
 *   ) {
 *     return this.usersService.findAll({ page, limit });
 *   }
 *
 *   // 使用 ValidationPipe 验证 DTO
 *   @Get('filter')
 *   filter(@Query(new ValidationPipe({ transform: true })) query: FilterDto) {
 *     return this.usersService.filter(query);
 *   }
 * }
 * ```
 */
export function Query(): ParameterDecorator;
export function Query(
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function Query(
  property: string,
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function Query(
  property?: string | (Type<PipeTransform> | PipeTransform),
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator {
  return createPipesRouteParamDecorator(RouteParamtypes.QUERY)(
    property,
    ...pipes,
  );
}

/**
 * @Body() 装饰器
 *
 * 提取请求体数据。
 * 主要用于 POST、PUT、PATCH 请求。
 * 支持管道进行类型转换和验证。
 *
 * @param property 要提取的属性名（可选）
 * @param pipes 应用于请求体的管道（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // 提取整个请求体
 *   @Post()
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   // 使用 ValidationPipe 验证
 *   @Post('register')
 *   register(@Body(ValidationPipe) registerDto: RegisterDto) {
 *     return this.authService.register(registerDto);
 *   }
 *
 *   // 提取单个属性
 *   @Patch(':id/role')
 *   updateRole(
 *     @Param('id') id: string,
 *     @Body('role') role: string,
 *   ) {
 *     return this.usersService.updateRole(id, role);
 *   }
 *
 *   // 提取属性并应用管道
 *   @Patch(':id/age')
 *   updateAge(
 *     @Param('id') id: string,
 *     @Body('age', ParseIntPipe) age: number,
 *   ) {
 *     return this.usersService.updateAge(id, age);
 *   }
 * }
 * ```
 */
export function Body(): ParameterDecorator;
export function Body(
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function Body(
  property: string,
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function Body(
  property?: string | (Type<PipeTransform> | PipeTransform),
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator {
  return createPipesRouteParamDecorator(RouteParamtypes.BODY)(
    property,
    ...pipes,
  );
}

/**
 * @RawBody() 装饰器
 *
 * 提取原始请求体（Buffer 格式）。
 * 用于需要访问未解析请求体的场景，如 Webhook 签名验证。
 *
 * 注意：需要在应用配置中启用 rawBody 选项。
 *
 * @param pipes 应用于原始请求体的管道（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * // main.ts - 启用 rawBody
 * const app = await NestFactory.create(AppModule, {
 *   rawBody: true,
 * });
 *
 * // webhook.controller.ts
 * @Controller('webhook')
 * export class WebhookController {
 *   @Post('stripe')
 *   handleStripeWebhook(
 *     @RawBody() rawBody: Buffer,
 *     @Headers('stripe-signature') signature: string,
 *   ) {
 *     // 使用原始请求体验证 Stripe 签名
 *     const event = this.stripeService.constructEvent(
 *       rawBody,
 *       signature,
 *       process.env.STRIPE_WEBHOOK_SECRET,
 *     );
 *     return this.webhookService.handleEvent(event);
 *   }
 * }
 * ```
 */
export function RawBody(): ParameterDecorator;
export function RawBody(
  ...pipes: (
    | Type<PipeTransform<Buffer | undefined>>
    | PipeTransform<Buffer | undefined>
  )[]
): ParameterDecorator;
export function RawBody(
  ...pipes: (
    | Type<PipeTransform<Buffer | undefined>>
    | PipeTransform<Buffer | undefined>
  )[]
): ParameterDecorator {
  return createPipesRouteParamDecorator(RouteParamtypes.RAW_BODY)(
    undefined,
    ...pipes,
  );
}

/**
 * @Param() 装饰器
 *
 * 提取路由参数（动态路由中的参数）。
 * 支持管道进行类型转换和验证。
 *
 * @param property 要提取的参数名（可选）
 * @param pipes 应用于参数的管道（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // 提取单个参数
 *   // GET /users/123
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {
 *     return this.usersService.findOne(id);
 *   }
 *
 *   // 使用 ParseIntPipe 转换为数字
 *   @Get(':id')
 *   findOneById(@Param('id', ParseIntPipe) id: number) {
 *     return this.usersService.findOne(id);
 *   }
 *
 *   // 使用 ParseUUIDPipe 验证 UUID 格式
 *   @Get(':uuid')
 *   findByUuid(@Param('uuid', ParseUUIDPipe) uuid: string) {
 *     return this.usersService.findByUuid(uuid);
 *   }
 *
 *   // 提取多个参数
 *   // GET /users/123/posts/456
 *   @Get(':userId/posts/:postId')
 *   findUserPost(
 *     @Param('userId') userId: string,
 *     @Param('postId') postId: string,
 *   ) {
 *     return this.postsService.findOne(userId, postId);
 *   }
 *
 *   // 提取所有参数作为对象
 *   @Get(':category/:id')
 *   findByCategory(@Param() params: { category: string; id: string }) {
 *     return this.usersService.findByCategory(params.category, params.id);
 *   }
 * }
 * ```
 */
export function Param(): ParameterDecorator;
export function Param(
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function Param(
  property: string,
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator;
export function Param(
  property?: string | (Type<PipeTransform> | PipeTransform),
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
): ParameterDecorator {
  return createPipesRouteParamDecorator(RouteParamtypes.PARAM)(
    property,
    ...pipes,
  );
}

/**
 * @HostParam() 装饰器
 *
 * 提取主机参数（用于子域名路由）。
 * 需要在控制器中配置 host 选项。
 *
 * @param property 要提取的主机参数名（可选）
 * @returns ParameterDecorator 参数装饰器
 *
 * @example
 * ```typescript
 * // 子域名路由
 * @Controller({ host: ':tenant.example.com' })
 * export class TenantController {
 *   @Get()
 *   getTenantData(@HostParam('tenant') tenant: string) {
 *     return this.tenantService.getData(tenant);
 *   }
 *
 *   // 获取所有主机参数
 *   @Get('info')
 *   getInfo(@HostParam() params: { tenant: string }) {
 *     return { tenant: params.tenant };
 *   }
 * }
 *
 * // 使用示例:
 * // 访问 acme.example.com -> tenant = 'acme'
 * // 访问 corp.example.com -> tenant = 'corp'
 * ```
 */
export function HostParam(): ParameterDecorator;
export function HostParam(property: string): ParameterDecorator;
export function HostParam(
  property?: string | (Type<PipeTransform> | PipeTransform),
): ParameterDecorator {
  return createRouteParamDecorator(RouteParamtypes.HOST)(property);
}

/**
 * @Req 别名
 *
 * @Request() 装饰器的简写形式
 */
export const Req = Request;

/**
 * @Res 别名
 *
 * @Response() 装饰器的简写形式
 */
export const Res = Response;
