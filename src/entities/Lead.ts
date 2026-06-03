export type PropertyType = 'rental' | 'sale';

export type PreferredPropertyType =
    | 'apartment'
    | 'house'
    | 'condo'
    | 'townhouse';

export interface RawLead {
    lead_id: number;
    name: string;
    phone: string;
    email: string;
    property_type: string;
    budget: number | string;
    location: string;
    preferred_property_type: string;
    contact_date: string;
    inquiry_notes: string;
    age?: number;
}

export interface CleanedLead {
    lead_id: number;
    name: string;
    phone: string;
    email: string;
    property_type: PropertyType;
    budget: number;
    location: string;
    preferred_property_type: PreferredPropertyType;
    contact_date: string;
    inquiry_notes: string;
    age?: number;
    isDuplicate: boolean;
}

export interface LeadValidationIssue {
    lead_id?: number;
    field: string;
    message: string;
}

export interface BudgetStats {
    average: number;
    min: number;
    max: number;
    count: number;
}

export interface LeadProfilingMetrics {
    totalLeads: number;
    uniqueLeadsByPhone: number;
    duplicateRecordCount: number;
    uniqueLocationCount: number;
    averageBudgetByPropertyType: {
        rental: BudgetStats | null;
        sale: BudgetStats | null;
    };
    averageInquiryRate: {
        timeframe: 'month';
        inquiriesByPeriod: Record<string, number>;
        averageInquiriesPerPeriod: number;
        periodCount: number;
    };
}

export interface LeadPhoneProfile {
    phone: string;
    name: string;
    email: string;
    rentalLeads: CleanedLead[];
    saleLeads: CleanedLead[];
    allLeads: CleanedLead[];
    locations: string[];
    totalInquiries: number;
}

export interface AnalyzedLeadData {
    processedAt: string;
    metrics: LeadProfilingMetrics;
    leads: CleanedLead[];
    profilesByPhone: Record<string, LeadPhoneProfile>;
    validationIssues: LeadValidationIssue[];
}
