use soroban_sdk::contracterror;

#[contracterror]
#[derive(Clone, Debug, PartialEq)]
pub enum InvoiceError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    NotAdmin = 3,
    NotFreelancer = 4,
    NotClient = 5,
    NotParty = 6,
    InvoiceNotFound = 7,
    InvalidStatus = 8,
    InvalidAmount = 9,
    InvalidDuration = 10,
    AlreadyFunded = 11,
    NotFunded = 12,
    MilestoneNotFound = 13,
    MilestoneAlreadyApproved = 14,
    MilestoneNotSubmitted = 15,
    DisputeAlreadyExists = 16,
    DisputeNotFound = 17,
    DisputeAlreadyResolved = 18,
    InvalidFeeRate = 19,
    ContractPaused = 20,
    TitleTooLong = 21,
    DescriptionTooLong = 22,
    InvalidMilestoneCount = 23,
    DueDateInPast = 24,
    InvalidRefundPct = 25,
    NotesTooLong = 26,
}
