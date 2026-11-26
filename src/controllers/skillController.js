import mongoose from 'mongoose';
import Skill from '../models/Skill.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// Clean in-memory skills store (no hardcoded dummy skills)
let localSkillsStore = [];

// @desc    Get all skills
// @route   GET /api/skills
// @access  Public
export const getSkills = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const skills = await Skill.find({ isActive: true }).sort({ displayOrder: 1, createdAt: 1 });
      return sendSuccess(res, 200, 'Skills fetched successfully', skills || []);
    }
    return sendSuccess(res, 200, 'Skills fetched successfully', localSkillsStore);
  } catch (error) {
    return sendSuccess(res, 200, 'Skills fetched successfully', localSkillsStore);
  }
};

// @desc    Create new skill
// @route   POST /api/skills
// @access  Private (Admin)
export const createSkill = async (req, res, next) => {
  try {
    const {
      name,
      category,
      proficiency,
      iconType,
      color,
      badgeText,
      badgeBg,
      badgeColor,
      displayOrder,
    } = req.body;

    if (!name) {
      return sendError(res, 400, 'Skill name is required');
    }

    // Check if skill already exists
    const existing = await Skill.findOne({ name: new RegExp(`^${name}$`, 'i') });
    if (existing) {
      existing.category = category || existing.category;
      existing.proficiency = proficiency ?? existing.proficiency;
      existing.iconType = iconType || existing.iconType;
      existing.color = color || existing.color;
      existing.isActive = true;
      await existing.save();
      return sendSuccess(res, 200, 'Skill updated in portfolio', existing);
    }

    const skill = await Skill.create({
      name,
      category: category || 'Frontend',
      proficiency: proficiency !== undefined ? proficiency : 90,
      iconType: iconType || name.toLowerCase().replace(/[^a-z0-9]/g, ''),
      color: color || '#3b82f6',
      badgeText: badgeText || '',
      badgeBg: badgeBg || '',
      badgeColor: badgeColor || '',
      displayOrder: displayOrder || 0,
      isActive: true,
    });

    return sendSuccess(res, 201, 'Skill created successfully', skill);
  } catch (error) {
    next(error);
  }
};

// @desc    Batch Add/Select Skills from Master Catalog
// @route   POST /api/skills/batch
// @access  Private (Admin)
export const batchAddSkills = async (req, res, next) => {
  try {
    const { skills } = req.body;
    if (!Array.isArray(skills) || skills.length === 0) {
      return sendError(res, 400, 'Please provide an array of skills');
    }

    const savedSkills = [];
    for (const item of skills) {
      const existing = await Skill.findOne({ name: new RegExp(`^${item.name}$`, 'i') });
      if (existing) {
        existing.proficiency = item.proficiency || existing.proficiency;
        existing.category = item.category || existing.category;
        existing.iconType = item.iconType || existing.iconType;
        existing.color = item.color || existing.color;
        existing.isActive = true;
        await existing.save();
        savedSkills.push(existing);
      } else {
        const created = await Skill.create({
          name: item.name,
          category: item.category || 'Frontend',
          proficiency: item.proficiency || 90,
          iconType: item.iconType || item.name.toLowerCase().replace(/[^a-z0-9]/g, ''),
          color: item.color || '#3b82f6',
          badgeText: item.badgeText || '',
          badgeBg: item.badgeBg || '',
          badgeColor: item.badgeColor || '',
          displayOrder: item.displayOrder || 0,
          isActive: true,
        });
        savedSkills.push(created);
      }
    }

    return sendSuccess(res, 200, `${savedSkills.length} skills added/updated in portfolio`, savedSkills);
  } catch (error) {
    next(error);
  }
};

// @desc    Update skill
// @route   PUT /api/skills/:id
// @access  Private (Admin)
export const updateSkill = async (req, res, next) => {
  try {
    const skill = await Skill.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!skill) return sendError(res, 404, 'Skill not found');
    return sendSuccess(res, 200, 'Skill updated successfully', skill);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete skill
// @route   DELETE /api/skills/:id
// @access  Private (Admin)
export const deleteSkill = async (req, res, next) => {
  try {
    const skill = await Skill.findByIdAndDelete(req.params.id);
    if (!skill) return sendError(res, 404, 'Skill not found');
    return sendSuccess(res, 200, 'Skill removed from portfolio successfully');
  } catch (error) {
    next(error);
  }
};
