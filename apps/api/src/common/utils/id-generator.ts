/**
 * Utility for generating uppercase alphanumeric IDs
 * Used for topicId and lessonId generation (12-14 chars)
 */
export class IdGenerator {
  private static readonly CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

  /**
   * Generate a random uppercase alphanumeric code
   * @param length - Length of the code (default: 14)
   * @returns Random uppercase alphanumeric string
   */
  static generateCode(length: number = 14): string {
    let result = ''
    for (let i = 0; i < length; i++) {
      result += this.CHARS.charAt(Math.floor(Math.random() * this.CHARS.length))
    }
    return result
  }

  /**
   * Generate a topic ID (12-14 chars)
   */
  static generateTopicId(): string {
    return this.generateCode(14)
  }

  /**
   * Generate a lesson ID (12-14 chars) 
   */
  static generateLessonId(): string {
    return this.generateCode(14)
  }
}