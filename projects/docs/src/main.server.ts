import { bootstrapApplication, type BootstrapContext } from '@angular/platform-browser';
import { provideServerRendering } from '@angular/platform-server';
import { mergeApplicationConfig } from '@angular/core';
import { App } from './app/app';
import { appConfig } from './app/app.config';

// Prerenders every docs route at build time so GitHub Pages serves each deep link with a 200.
export default (context: BootstrapContext) =>
  bootstrapApplication(App, mergeApplicationConfig(appConfig, { providers: [provideServerRendering()] }), context);
