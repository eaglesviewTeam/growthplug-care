import { Module } from '@nestjs/common';
import { ProductGuideAdminController, ProductGuideReadController } from './product-guide.controller';
import { ProductGuideService } from './product-guide.service';

@Module({ controllers: [ProductGuideReadController, ProductGuideAdminController], providers: [ProductGuideService] })
export class ProductGuideModule {}
