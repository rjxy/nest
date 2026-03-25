/**
 * @fileoverview HTTP 装饰器模块索引
 *
 * 本文件导出所有 HTTP 相关的装饰器，包括路由映射、参数提取、响应控制等。
 *
 * 装饰器分类:
 *
 * 1. 路由映射装饰器（request-mapping）:
 *    - @Get(), @Post(), @Put(), @Patch(), @Delete(): 标准 HTTP 方法
 *    - @Options(), @Head(), @All(): 其他 HTTP 方法
 *    - @Search(): 搜索方法
 *    - WebDAV 系列: @Propfind(), @Proppatch(), @Mkcol(), @Copy(), @Move(), @Lock(), @Unlock()
 *
 * 2. 路由参数装饰器（route-params）:
 *    - @Body(): 请求体
 *    - @Query(): 查询参数
 *    - @Param(): 路由参数
 *    - @Headers(): 请求头
 *    - @Request()/@Req(): 请求对象
 *    - @Response()/@Res(): 响应对象
 *    - @Ip(): IP 地址
 *    - @Session(): 会话对象
 *    - @UploadedFile(), @UploadedFiles(): 上传文件
 *    - @HostParam(): 主机参数
 *
 * 3. 响应控制装饰器:
 *    - @HttpCode(): 设置响应状态码
 *    - @Header(): 设置响应头
 *    - @Redirect(): 重定向
 *    - @Render(): 模板渲染
 *
 * 4. 特殊功能:
 *    - @Sse(): Server-Sent Events
 *    - createParamDecorator(): 创建自定义参数装饰器
 *
 * 典型的控制器使用示例:
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   @Get()                                    // 路由映射
 *   @Header('Cache-Control', 'max-age=60')    // 响应头
 *   findAll(@Query() query: FindUsersDto) {}  // 参数提取
 *
 *   @Get(':id')
 *   findOne(@Param('id', ParseIntPipe) id: number) {}
 *
 *   @Post()
 *   @HttpCode(201)                            // 状态码
 *   create(@Body() dto: CreateUserDto) {}
 *
 *   @Delete(':id')
 *   @HttpCode(204)
 *   remove(@Param('id') id: string) {}
 * }
 * ```
 */

// 路由映射装饰器（HTTP 方法 + 路径）
export * from './request-mapping.decorator';

// 路由参数装饰器（从请求中提取数据）
export * from './route-params.decorator';

// HTTP 状态码装饰器
export * from './http-code.decorator';

// 自定义参数装饰器工厂
export * from './create-route-param-metadata.decorator';

// 模板渲染装饰器
export * from './render.decorator';

// 响应头装饰器
export * from './header.decorator';

// 重定向装饰器
export * from './redirect.decorator';

// Server-Sent Events 装饰器
export * from './sse.decorator';
