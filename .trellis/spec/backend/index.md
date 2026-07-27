# Backend Development Guidelines

> Best practices for backend development in this project.

---

## Overview

This directory contains guidelines for backend development. Fill in each file with your project's specific conventions.

---

## Guidelines Index

| Guide | Description | Status |
|-------|-------------|--------|
| [Directory Structure](./directory-structure.md) | Module organization and file layout | To fill |
| [Database Guidelines](./database-guidelines.md) | ORM patterns, queries, migrations | To fill |
| [Error Handling](./error-handling.md) | Error types, handling strategies | To fill |
| [Quality Guidelines](./quality-guidelines.md) | Code standards, forbidden patterns | To fill |
| [Logging Guidelines](./logging-guidelines.md) | Structured logging, log levels | To fill |
| [Runtime Authentication Contract](./runtime-auth-contract.md) | PostgreSQL startup, JWT API, and browser session boundary | Active |
| [Single-Module Assignment Contract](./assignment-contract.md) | Assignment snapshots, recipient scope, state/time projection, and APIs | Active |
| [Training Persistence Contract](./training-persistence-contract.md) | Attempts, checkpoints, events, idempotency, server scoring, learning projection, and evaluations | Active |
| [Teacher Analytics Contract](./teacher-analytics-contract.md) | Read-only teacher overview, assignment result distribution, and student learning profile; projection consistency and confidentiality boundary | Active |
| [Structure Course Content](./structure-course-content.md) | Versioned Quad X course payload and validation boundary | Active |
| [Circuit Course Content](./circuit-course-content.md) | Versioned Quad X wiring workflow, system groups, and safety gates | Active |
| [Assembly Course Content](./assembly-course-content.md) | Versioned eight-step assembly payload and station-level target boundary | Active |
| [Fault Course Content](./fault-course-content.md) | Versioned Quad X fault lab systems, probes, remedies, and scenarios | Active |
| [Flight Training Content](./flight-training-content.md) | Versioned lightweight flight-training configuration contract | Active |

---

## How to Fill These Guidelines

For each guideline file:

1. Document your project's **actual conventions** (not ideals)
2. Include **code examples** from your codebase
3. List **forbidden patterns** and why
4. Add **common mistakes** your team has made

The goal is to help AI assistants and new team members understand how YOUR project works.

---

**Language**: All documentation should be written in **English**.
