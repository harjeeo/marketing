import { Controller, Get, Param, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { AnalyticsService } from './analytics.service';

@Controller('workspaces/:workspaceId/whatsapp/analytics')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get('overview')
  getOverview(@Param('workspaceId') workspaceId: string) {
    return this.service.getOverview(workspaceId);
  }

  @Get('export.csv')
  async exportCsv(@Param('workspaceId') workspaceId: string, @Res() res: Response) {
    const csv = await this.service.exportCsv(workspaceId);
    res.set({
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="analytics-report.csv"',
    });
    res.send(csv);
  }

  @Get('export.pdf')
  async exportPdf(@Param('workspaceId') workspaceId: string, @Res() res: Response) {
    const pdf = await this.service.exportPdf(workspaceId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="analytics-report.pdf"',
    });
    res.send(pdf);
  }
}
