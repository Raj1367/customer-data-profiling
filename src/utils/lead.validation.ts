import {
    PreferredPropertyType,
    PropertyType,
    RawLead,
    LeadValidationIssue,
} from '../entities/Lead';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_AGE = 18;
const MAX_AGE = 120;

const PROPERTY_TYPES: PropertyType[] = ['rental', 'sale'];
const PREFERRED_PROPERTY_TYPES: PreferredPropertyType[] = [
    'apartment',
    'house',
    'condo',
    'townhouse',
];

export function standardizePhone(phone: string): string | null {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
        return null;
    }
    return `+${digits}`;
}

export function isValidEmail(email: string): boolean {
    return EMAIL_REGEX.test(email.trim().toLowerCase());
}

export function standardizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function normalizePropertyType(value: string): PropertyType | null {
    const normalized = value.trim().toLowerCase();
    return PROPERTY_TYPES.includes(normalized as PropertyType)
        ? (normalized as PropertyType)
        : null;
}

export function normalizePreferredPropertyType(
    value: string
): PreferredPropertyType | null {
    const normalized = value.trim().toLowerCase();
    return PREFERRED_PROPERTY_TYPES.includes(normalized as PreferredPropertyType)
        ? (normalized as PreferredPropertyType)
        : null;
}

export function standardizeBudget(budget: number | string): number | null {
    const amount =
        typeof budget === 'string' ? parseFloat(budget.replace(/[,$]/g, '')) : budget;
    if (Number.isNaN(amount) || amount < 0) {
        return null;
    }
    return Math.round(amount);
}

export function standardizeLocation(location: string): string {
    return location
        .trim()
        .replace(/\s+/g, ' ')
        .split(' ')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
}

export function validateAge(age: number | undefined): string | null {
    if (age === undefined) {
        return null;
    }
    if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) {
        return `Age must be between ${MIN_AGE} and ${MAX_AGE}`;
    }
    return null;
}

export function validateRawLead(raw: RawLead): LeadValidationIssue[] {
    const issues: LeadValidationIssue[] = [];
    const leadId = raw.lead_id;

    if (!raw.name?.trim()) {
        issues.push({ lead_id: leadId, field: 'name', message: 'Name is required' });
    }

    if (!standardizePhone(raw.phone ?? '')) {
        issues.push({
            lead_id: leadId,
            field: 'phone',
            message: 'Invalid phone number format',
        });
    }

    if (!raw.email || !isValidEmail(raw.email)) {
        issues.push({
            lead_id: leadId,
            field: 'email',
            message: 'Invalid email address',
        });
    }

    if (!normalizePropertyType(raw.property_type ?? '')) {
        issues.push({
            lead_id: leadId,
            field: 'property_type',
            message: 'Property type must be rental or sale',
        });
    }

    if (standardizeBudget(raw.budget) === null) {
        issues.push({
            lead_id: leadId,
            field: 'budget',
            message: 'Budget must be a valid non-negative number',
        });
    }

    if (!raw.location?.trim()) {
        issues.push({
            lead_id: leadId,
            field: 'location',
            message: 'Location is required',
        });
    }

    if (!normalizePreferredPropertyType(raw.preferred_property_type ?? '')) {
        issues.push({
            lead_id: leadId,
            field: 'preferred_property_type',
            message: 'Preferred property type must be apartment, house, condo, or townhouse',
        });
    }

    if (!raw.contact_date || Number.isNaN(Date.parse(raw.contact_date))) {
        issues.push({
            lead_id: leadId,
            field: 'contact_date',
            message: 'Invalid contact date',
        });
    }

    const ageError = validateAge(raw.age);
    if (ageError) {
        issues.push({ lead_id: leadId, field: 'age', message: ageError });
    }

    return issues;
}
