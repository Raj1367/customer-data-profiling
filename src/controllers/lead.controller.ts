import { controller, httpGet, httpPost } from 'inversify-express-utils';
import { Request, Response } from 'express';
import { inject } from 'inversify';
import { LeadService } from '../services/lead.service';
import { RawLead } from '../entities/Lead';

@controller('')
export class LeadController {
    constructor(@inject(LeadService) private readonly leadService: LeadService) {}

    @httpPost('/analyze')
    async analyze(req: Request, res: Response) {
        const sourceLeads = Array.isArray(req.body) ? (req.body as RawLead[]) : undefined;
        const result = await this.leadService.analyzeLeads(sourceLeads);
        return res.status(200).json({
            message: 'Lead data analyzed and stored successfully',
            processedAt: result.processedAt,
            metrics: result.metrics,
            storedRecords: result.leads.length,
            validationIssueCount: result.validationIssues.length,
        });
    }

    @httpGet('/leadSummary')
    async leadSummary(_req: Request, res: Response) {
        const summary = await this.leadService.getLeadSummary();
        return res.status(200).json(summary);
    }

    @httpGet('/lead/:leadPhoneNumber')
    async getLeadByPhone(req: Request, res: Response) {
        const profile = await this.leadService.getLeadByPhone(
            req.params.leadPhoneNumber
        );

        if (!profile) {
            return res.status(404).json({
                message: 'Lead not found for the provided phone number',
            });
        }

        return res.status(200).json(profile);
    }
}
