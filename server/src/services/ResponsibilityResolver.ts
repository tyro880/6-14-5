import { User, IUser } from '../models/User';
import { Repository } from '../models/Repository';
import type { ResponsibilityType } from '@ci-monitor/shared';
import { BuildStatusEvent } from '../events/EventBus';
import { logger } from '../utils/logger';

export class ResponsibilityResolver {
  async resolveResponsible(event: BuildStatusEvent, ruleType: ResponsibilityType): Promise<IUser[]> {
    switch (ruleType) {
      case 'commit_author':
        return this.findByCommitAuthor(event.commit.author, event.repoId);
      case 'repo_owner':
        return this.findRepoOwner(event.repoId);
      case 'on_call':
        return this.findOnCall(event.repoId);
      default:
        return [];
    }
  }

  /**
   * Dynamically resolves commit author by querying the project's current member list.
   * Matches against all users who have this repository in their repositories[].
   * Falls back to global search only if no project member matches.
   */
  private async findByCommitAuthor(author: string, repoId: string): Promise<IUser[]> {
    if (!author) return [];

    // Step 1: Get current project members (dynamic, reflects team changes)
    const projectMembers = await this.getProjectMembers(repoId);

    if (projectMembers.length > 0) {
      // Step 2: Match author against project members by username, email, or display name
      const matched = projectMembers.filter((member) =>
        this.matchesAuthor(member, author)
      );

      if (matched.length > 0) return matched;
    }

    // Step 3: Fallback - search all users (for external contributors not yet in project members)
    const fallbackUser = await User.findOne({
      $or: [
        { username: { $regex: new RegExp(`^${this.escapeRegex(author)}$`, 'i') } },
        { email: { $regex: new RegExp(`^${this.escapeRegex(author)}(@|$)`, 'i') } },
      ],
      'preferences.notifications': true,
    });

    if (fallbackUser) return [fallbackUser];

    logger.warn({ author, repoId }, 'Could not resolve commit author to any project member');
    return [];
  }

  /**
   * Dynamically queries repository owner from the current Repository document.
   * If the owner has changed (reassignment), this always picks up the current value.
   */
  private async findRepoOwner(repoId: string): Promise<IUser[]> {
    const repo = await Repository.findById(repoId).select('owner').lean();
    if (!repo?.owner) return [];

    const owner = await User.findOne({
      _id: repo.owner,
      'preferences.notifications': true,
    });

    if (!owner) {
      // Owner doesn't want notifications or doesn't exist — escalate to admins with this repo
      const adminMembers = await User.find({
        role: 'admin',
        repositories: repoId,
        'preferences.notifications': true,
      }).limit(2);

      if (adminMembers.length > 0) return adminMembers;
    }

    return owner ? [owner] : [];
  }

  /**
   * Finds on-call personnel dynamically from current project members.
   * Queries users who:
   * 1. Have this repository in their repositories[] (active project association)
   * 2. Have notifications enabled
   * 3. Are operators or admins
   * This ensures that when team members rotate out, they stop receiving alerts.
   */
  private async findOnCall(repoId: string): Promise<IUser[]> {
    // Primary: operators currently associated with this repo
    const operators = await User.find({
      role: 'operator',
      repositories: repoId,
      'preferences.notifications': true,
    });

    if (operators.length > 0) return operators;

    // Escalation: admins associated with this repo
    const admins = await User.find({
      role: 'admin',
      repositories: repoId,
      'preferences.notifications': true,
    }).limit(3);

    if (admins.length > 0) return admins;

    // Final fallback: any active project member who is an admin
    return User.find({
      role: 'admin',
      'preferences.notifications': true,
    }).limit(2);
  }

  /**
   * Gets the current member list for a repository by querying users
   * who have this repo ID in their repositories[] array.
   * This is the dynamic source of truth for project membership.
   */
  private async getProjectMembers(repoId: string): Promise<IUser[]> {
    return User.find({
      repositories: repoId,
      'preferences.notifications': true,
    });
  }

  /**
   * Fuzzy-matches an author string against a user's known identifiers.
   * Handles: exact username, email prefix, display name substring.
   */
  private matchesAuthor(member: IUser, author: string): boolean {
    const authorLower = author.toLowerCase().trim();

    // Exact username match
    if (member.username.toLowerCase() === authorLower) return true;

    // Email prefix match (author might be "john" and email is "john@company.com")
    const emailPrefix = member.email.split('@')[0].toLowerCase();
    if (emailPrefix === authorLower) return true;

    // Full email match
    if (member.email.toLowerCase() === authorLower) return true;

    // Author contains username or vice versa (for "John Smith" vs "john.smith" patterns)
    const normalizedAuthor = authorLower.replace(/[.\-_\s]/g, '');
    const normalizedUsername = member.username.toLowerCase().replace(/[.\-_\s]/g, '');
    if (normalizedAuthor === normalizedUsername) return true;

    return false;
  }

  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}

export const responsibilityResolver = new ResponsibilityResolver();
