CREATE TABLE documents (
    id VARCHAR(40) PRIMARY KEY,
    payload TEXT NOT NULL
);
CREATE TABLE history (
    document_id VARCHAR(40) REFERENCES documents(id),
    sequence_no INTEGER NOT NULL,
    event_data TEXT NOT NULL,
    PRIMARY KEY(document_id,sequence_no)
);
