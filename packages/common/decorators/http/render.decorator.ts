/**
 * @fileoverview Render 模板渲染装饰器
 *
 * @Render() 装饰器用于指定路由处理器返回时要渲染的模板。
 * 配合模板引擎（如 Handlebars、EJS、Pug）实现服务端渲染（SSR）。
 *
 * 核心概念:
 * - MVC 架构: Model-View-Controller 模式
 * - 模板引擎: 将数据和模板结合生成 HTML
 * - 服务端渲染: 在服务器端生成完整的 HTML 页面
 *
 * 支持的模板引擎:
 * - Handlebars (hbs)
 * - EJS
 * - Pug (Jade)
 * - Mustache
 * - Nunjucks
 *
 * 元数据存储:
 * - RENDER_METADATA: 存储模板名称
 */

import { RENDER_METADATA } from '../../constants';

/**
 * @Render() 装饰器
 *
 * 指定路由处理器要渲染的模板文件。
 * 处理器的返回值将作为模板的数据上下文。
 *
 * @param template 模板文件名（不含扩展名）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * // main.ts - 配置模板引擎
 * import { NestFactory } from '@nestjs/core';
 * import { NestExpressApplication } from '@nestjs/platform-express';
 * import { join } from 'path';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create<NestExpressApplication>(AppModule);
 *
 *   // 设置视图目录
 *   app.setBaseViewsDir(join(__dirname, '..', 'views'));
 *
 *   // 设置模板引擎
 *   app.setViewEngine('hbs');
 *
 *   await app.listen(3000);
 * }
 * ```
 *
 * @example
 * ```typescript
 * // views/index.hbs - Handlebars 模板
 * // <!DOCTYPE html>
 * // <html>
 * // <head><title>{{title}}</title></head>
 * // <body>
 * //   <h1>Hello, {{name}}!</h1>
 * //   <ul>
 * //     {{#each items}}
 * //       <li>{{this}}</li>
 * //     {{/each}}
 * //   </ul>
 * // </body>
 * // </html>
 *
 * @Controller()
 * export class AppController {
 *   // 渲染 views/index.hbs 模板
 *   @Get()
 *   @Render('index')
 *   getIndex() {
 *     // 返回值作为模板数据
 *     return {
 *       title: '首页',
 *       name: 'NestJS',
 *       items: ['Item 1', 'Item 2', 'Item 3'],
 *     };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 完整的 MVC 控制器示例
 * @Controller('posts')
 * export class PostsController {
 *   constructor(private readonly postsService: PostsService) {}
 *
 *   // 文章列表页
 *   @Get()
 *   @Render('posts/list')
 *   async list() {
 *     const posts = await this.postsService.findAll();
 *     return {
 *       title: '文章列表',
 *       posts,
 *     };
 *   }
 *
 *   // 文章详情页
 *   @Get(':id')
 *   @Render('posts/detail')
 *   async detail(@Param('id') id: string) {
 *     const post = await this.postsService.findOne(id);
 *     return {
 *       title: post.title,
 *       post,
 *     };
 *   }
 *
 *   // 创建文章表单页
 *   @Get('new')
 *   @Render('posts/form')
 *   createForm() {
 *     return {
 *       title: '创建文章',
 *       action: '/posts',
 *       method: 'POST',
 *     };
 *   }
 *
 *   // 编辑文章表单页
 *   @Get(':id/edit')
 *   @Render('posts/form')
 *   async editForm(@Param('id') id: string) {
 *     const post = await this.postsService.findOne(id);
 *     return {
 *       title: '编辑文章',
 *       post,
 *       action: `/posts/${id}`,
 *       method: 'PUT',
 *     };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 使用 EJS 模板引擎
 * // views/users/profile.ejs
 * // <html>
 * // <body>
 * //   <h1><%= user.name %></h1>
 * //   <p>Email: <%= user.email %></p>
 * //   <% if (user.isAdmin) { %>
 * //     <span class="badge">Admin</span>
 * //   <% } %>
 * // </body>
 * // </html>
 *
 * @Controller('users')
 * export class UsersController {
 *   @Get(':id/profile')
 *   @Render('users/profile')
 *   async getProfile(@Param('id') id: string) {
 *     const user = await this.usersService.findOne(id);
 *     return { user };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 使用 Pug 模板引擎
 * // views/dashboard.pug
 * // html
 * //   head
 * //     title= title
 * //   body
 * //     h1 Dashboard
 * //     each stat in stats
 * //       .stat-card
 * //         h3= stat.label
 * //         p= stat.value
 *
 * @Controller('dashboard')
 * export class DashboardController {
 *   @Get()
 *   @Render('dashboard')
 *   async getDashboard() {
 *     const stats = await this.statsService.getAll();
 *     return {
 *       title: '仪表盘',
 *       stats,
 *     };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 错误页面渲染
 * @Controller()
 * export class ErrorController {
 *   @Get('error')
 *   @Render('error')
 *   showError(@Query('code') code: string) {
 *     const messages = {
 *       '404': '页面未找到',
 *       '500': '服务器错误',
 *       '403': '无权访问',
 *     };
 *     return {
 *       code,
 *       message: messages[code] || '未知错误',
 *     };
 *   }
 * }
 * ```
 */
export function Render(template: string): MethodDecorator {
  return (
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    // 将模板名称存储到方法的元数据
    // NestJS 会在响应时使用此模板渲染返回的数据
    Reflect.defineMetadata(RENDER_METADATA, template, descriptor.value);
    return descriptor;
  };
}
