import { injectable } from 'inversify';
import fs from 'fs/promises';
import path from 'path';
import {
    AnalyzedLeadData,
    BudgetStats,
    CleanedLead,
    LeadPhoneProfile,
    LeadProfilingMetrics,
    LeadValidationIssue,
    PropertyType,
    RawLead,
} from '../entities/Lead';
import {
    normalizePreferredPropertyType,
    normalizePropertyType,
    standardizeBudget,
    standardizeEmail,
    standardizeLocation,
    standardizePhone,
    validateRawLead,
} from '../utils/lead.validation';

const SAMPLE_DATA_PATH = path.join(
    process.cwd(),
    'src/data/sample_lead_data.json'
);
const ANALYZED_DATA_PATH = path.join(
    process.cwd(),
    'src/data/analyzed_leads.json'
);

@injectable()
export class LeadService {
    private analyzedData: AnalyzedLeadData | null = null;

    async analyzeLeads(sourceLeads?: RawLead[]): Promise<AnalyzedLeadData> {
        const rawLeads = sourceLeads ?? (await this.loadSampleLeads());
        const validationIssues: LeadValidationIssue[] = [];
        const cleanedLeads: CleanedLead[] = [];
        const seenPhones = new Set<string>();

        for (const raw of rawLeads) {
            const issues = validateRawLead(raw);
            if (issues.length > 0) {
                validationIssues.push(...issues);
                continue;
            }

            const phone = standardizePhone(raw.phone)!;
            const isDuplicate = seenPhones.has(phone);
            seenPhones.add(phone);

            const cleaned: CleanedLead = {
                lead_id: raw.lead_id,
                name: raw.name.trim(),
                phone,
                email: standardizeEmail(raw.email),
                property_type: normalizePropertyType(raw.property_type)!,
                budget: standardizeBudget(raw.budget)!,
                location: standardizeLocation(raw.location),
                preferred_property_type: normalizePreferredPropertyType(
                    raw.preferred_property_type
                )!,
                contact_date: raw.contact_date,
                inquiry_notes: raw.inquiry_notes?.trim() ?? '',
                isDuplicate,
            };

            if (raw.age !== undefined) {
                cleaned.age = raw.age;
            }

            cleanedLeads.push(cleaned);
        }

        const profilesByPhone = this.buildProfilesByPhone(cleanedLeads);
        const metrics = this.computeMetrics(cleanedLeads);

        const analyzed: AnalyzedLeadData = {
            processedAt: new Date().toISOString(),
            metrics,
            leads: cleanedLeads,
            profilesByPhone,
            validationIssues,
        };

        await this.saveAnalyzedData(analyzed);
        this.analyzedData = analyzed;
        return analyzed;
    }

    async getLeadSummary(): Promise<LeadProfilingMetrics> {
        const data = await this.ensureAnalyzedData();
        return data.metrics;
    }

    async getLeadByPhone(phone: string): Promise<LeadPhoneProfile | null> {
        const data = await this.ensureAnalyzedData();
        const standardized = standardizePhone(decodeURIComponent(phone));
        if (!standardized) {
            return null;
        }
        return data.profilesByPhone[standardized] ?? null;
    }

    private async ensureAnalyzedData(): Promise<AnalyzedLeadData> {
        if (this.analyzedData) {
            return this.analyzedData;
        }

        try {
            const content = await fs.readFile(ANALYZED_DATA_PATH, 'utf-8');
            this.analyzedData = JSON.parse(content) as AnalyzedLeadData;
            return this.analyzedData;
        } catch {
            return this.analyzeLeads();
        }
    }

    private async loadSampleLeads(): Promise<RawLead[]> {
        const content = await fs.readFile(SAMPLE_DATA_PATH, 'utf-8');
        return JSON.parse(content) as RawLead[];
    }

    private async saveAnalyzedData(data: AnalyzedLeadData): Promise<void> {
        await fs.writeFile(ANALYZED_DATA_PATH, JSON.stringify(data, null, 2));
    }

    private buildProfilesByPhone(
        leads: CleanedLead[]
    ): Record<string, LeadPhoneProfile> {
        const profiles: Record<string, LeadPhoneProfile> = {};

        for (const lead of leads) {
            if (!profiles[lead.phone]) {
                profiles[lead.phone] = {
                    phone: lead.phone,
                    name: lead.name,
                    email: lead.email,
                    rentalLeads: [],
                    saleLeads: [],
                    allLeads: [],
                    locations: [],
                    totalInquiries: 0,
                };
            }

            const profile = profiles[lead.phone];
            profile.allLeads.push(lead);
            profile.totalInquiries += 1;

            if (lead.property_type === 'rental') {
                profile.rentalLeads.push(lead);
            } else {
                profile.saleLeads.push(lead);
            }

            if (!profile.locations.includes(lead.location)) {
                profile.locations.push(lead.location);
            }

            profile.name = lead.name;
            profile.email = lead.email;
        }

        return profiles;
    }

    private computeMetrics(leads: CleanedLead[]): LeadProfilingMetrics {
        const uniquePhones = new Set(leads.map((l) => l.phone));
        const uniqueLocations = new Set(leads.map((l) => l.location));
        const duplicateRecordCount = leads.filter((l) => l.isDuplicate).length;

        return {
            totalLeads: leads.length,
            uniqueLeadsByPhone: uniquePhones.size,
            duplicateRecordCount,
            uniqueLocationCount: uniqueLocations.size,
            averageBudgetByPropertyType: {
                rental: this.budgetStatsForType(leads, 'rental'),
                sale: this.budgetStatsForType(leads, 'sale'),
            },
            averageInquiryRate: this.computeInquiryRate(leads),
        };
    }

    private budgetStatsForType(
        leads: CleanedLead[],
        propertyType: PropertyType
    ): BudgetStats | null {
        const budgets = leads
            .filter((l) => l.property_type === propertyType)
            .map((l) => l.budget);

        if (budgets.length === 0) {
            return null;
        }

        const sum = budgets.reduce((acc, b) => acc + b, 0);
        return {
            average: Math.round(sum / budgets.length),
            min: Math.min(...budgets),
            max: Math.max(...budgets),
            count: budgets.length,
        };
    }

    private computeInquiryRate(leads: CleanedLead[]) {
        const inquiriesByPeriod: Record<string, number> = {};

        for (const lead of leads) {
            const period = lead.contact_date.slice(0, 7);
            inquiriesByPeriod[period] = (inquiriesByPeriod[period] ?? 0) + 1;
        }

        const periodCount = Object.keys(inquiriesByPeriod).length;
        const totalInquiries = leads.length;
        const averageInquiriesPerPeriod =
            periodCount > 0
                ? Math.round((totalInquiries / periodCount) * 100) / 100
                : 0;

        return {
            timeframe: 'month' as const,
            inquiriesByPeriod,
            averageInquiriesPerPeriod,
            periodCount,
        };
    }
}
