/**
 * @fileoverview NestJS 装饰器模块总索引
 *
 * 本文件聚合导出所有 NestJS 公共装饰器。
 * 装饰器是 NestJS 的核心特性，通过元数据编程实现依赖注入、路由映射等功能。
 *
 * 装饰器分类概览:
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 一、Core 核心装饰器 (./core)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * 依赖注入:
 *   @Injectable()     - 标记类为可注入的 Provider
 *   @Inject()         - 显式指定注入的 token
 *   @Optional()       - 标记依赖为可选
 *   @Dependencies()   - JavaScript 中声明依赖
 *
 * 控制器:
 *   @Controller()     - 标记类为控制器
 *   @Bind()           - JavaScript 中绑定参数装饰器
 *
 * 异常处理:
 *   @Catch()          - 标记类为异常过滤器
 *   @UseFilters()     - 应用异常过滤器
 *
 * 管道、守卫、拦截器:
 *   @UseGuards()      - 应用守卫（认证/授权）
 *   @UseInterceptors() - 应用拦截器（日志/转换/缓存）
 *   @UsePipes()       - 应用管道（验证/转换）
 *
 * 元数据:
 *   @SetMetadata()    - 设置自定义元数据
 *
 * 工具:
 *   applyDecorators() - 组合多个装饰器
 *   @Version()        - API 版本控制
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 二、Modules 模块装饰器 (./modules)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   @Module()         - 定义模块
 *   @Global()         - 声明为全局模块
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 三、HTTP 装饰器 (./http)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * 路由映射:
 *   @Get()            - GET 请求
 *   @Post()           - POST 请求
 *   @Put()            - PUT 请求
 *   @Patch()          - PATCH 请求
 *   @Delete()         - DELETE 请求
 *   @Options()        - OPTIONS 请求
 *   @Head()           - HEAD 请求
 *   @All()            - 所有 HTTP 方法
 *
 * 参数提取:
 *   @Body()           - 请求体
 *   @Query()          - 查询参数
 *   @Param()          - 路由参数
 *   @Headers()        - 请求头
 *   @Req()/@Request() - 请求对象
 *   @Res()/@Response()- 响应对象
 *   @Ip()             - IP 地址
 *   @Session()        - 会话对象
 *   @UploadedFile()   - 上传的单个文件
 *   @UploadedFiles()  - 上传的多个文件
 *   @HostParam()      - 主机参数
 *
 * 响应控制:
 *   @HttpCode()       - 设置响应状态码
 *   @Header()         - 设置响应头
 *   @Redirect()       - 重定向
 *   @Render()         - 模板渲染
 *
 * 特殊功能:
 *   @Sse()            - Server-Sent Events
 *   createParamDecorator() - 创建自定义参数装饰器
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 请求处理流程（装饰器执行顺序）
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   HTTP Request
 *        ↓
 *   [Middleware]          中间件
 *        ↓
 *   [@UseGuards]          守卫 → 决定是否允许继续
 *        ↓
 *   [@UseInterceptors]    拦截器（前置）
 *        ↓
 *   [@UsePipes]           管道 → 数据验证/转换
 *        ↓
 *   [@Body/@Query/...]    参数装饰器 → 提取数据
 *        ↓
 *   [Controller Method]   控制器方法执行
 *        ↓
 *   [@UseInterceptors]    拦截器（后置）
 *        ↓
 *   [@UseFilters]         异常过滤器（如有异常）
 *        ↓
 *   HTTP Response
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 典型控制器示例
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * ```typescript
 * @Controller('users')
 * @UseGuards(AuthGuard)
 * @UseInterceptors(LoggingInterceptor)
 * export class UsersController {
 *   constructor(private readonly usersService: UsersService) {}
 *
 *   @Get()
 *   @Header('Cache-Control', 'max-age=60')
 *   findAll(@Query() query: FindUsersDto): Promise<User[]> {
 *     return this.usersService.findAll(query);
 *   }
 *
 *   @Get(':id')
 *   findOne(@Param('id', ParseIntPipe) id: number): Promise<User> {
 *     return this.usersService.findOne(id);
 *   }
 *
 *   @Post()
 *   @HttpCode(201)
 *   @UsePipes(ValidationPipe)
 *   create(@Body() createUserDto: CreateUserDto): Promise<User> {
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   @Put(':id')
 *   @UseGuards(OwnerGuard)
 *   update(
 *     @Param('id') id: string,
 *     @Body() updateUserDto: UpdateUserDto,
 *   ): Promise<User> {
 *     return this.usersService.update(id, updateUserDto);
 *   }
 *
 *   @Delete(':id')
 *   @HttpCode(204)
 *   @Roles('admin')
 *   remove(@Param('id') id: string): Promise<void> {
 *     return this.usersService.remove(id);
 *   }
 * }
 * ```
 */

// 核心装饰器（依赖注入、控制器、守卫、拦截器、管道、异常过滤器等）
export * from './core';

// 模块装饰器（@Module, @Global）
export * from './modules';

// HTTP 装饰器（路由映射、参数提取、响应控制等）
export * from './http';
